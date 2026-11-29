import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs, writeBatch, doc, increment, Timestamp } from "firebase/firestore";
import firebaseConfig from "./firebase-applet-config.json" with { type: "json" };

import admin from "firebase-admin";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Client for Vite middleware tracking (if needed) or just use Admin for everything server-side
const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firebase Admin
if (admin.apps.length === 0) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const adminDb = admin.firestore();
// If you use a non-default database, you'd use admin.firestore(databaseId)

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Background Worker: Maturation Logic
  // Using Admin SDK to bypass security rules
  setInterval(async () => {
    try {
      const now = admin.firestore.Timestamp.now();
      const snapshot = await adminDb.collection("investments")
        .where("status", "==", "running")
        .where("endsAt", "<=", now)
        .get();

      if (snapshot.empty) return;

      console.log(`[Worker] Found ${snapshot.size} matured investments. Processing...`);

      const batch = adminDb.batch();
      let count = 0;
      
      for (const investmentDoc of snapshot.docs) {
        const inv = investmentDoc.data();
        const invId = investmentDoc.id;

        // 1. Mark as completed
        batch.update(adminDb.collection("investments").doc(invId), {
          status: "completed",
          processedAt: now
        });

        // 2. Credit User
        batch.update(adminDb.collection("users").doc(inv.userId), {
          balance: admin.firestore.FieldValue.increment(inv.totalReturn || 0),
          totalEarnings: admin.firestore.FieldValue.increment(inv.profit || 0)
        });
        count++;
      }

      if (count > 0) {
        await batch.commit();
        console.log(`[Worker] Successfully credited ${count} payouts.`);
      }
    } catch (error: any) {
      // Log more detail if it's a permission error
      console.error("[Worker] Error in maturation loop:", error.message || error);
    }
  }, 60000); // 1 minute interval

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", worker: "active" });
  });

  const PRIMARY_ADMIN_EMAIL = "btechtools.ng@gmail.com";

  app.post("/api/admin/verify-session", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ isAdmin: false, error: "Authentication required" });
      }

      const idToken = authHeader.slice(7).trim();
      if (!idToken) {
        return res.status(401).json({ isAdmin: false, error: "Invalid token" });
      }

      const decoded = await admin.auth().verifyIdToken(idToken);
      const tokenEmail = (decoded.email || "").trim().toLowerCase();
      let isAdmin = decoded.admin === true || tokenEmail === PRIMARY_ADMIN_EMAIL;

      const envEmails = (process.env.ADMIN_EMAILS || "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      if (!isAdmin && tokenEmail && envEmails.includes(tokenEmail)) {
        isAdmin = true;
      }

      if (!isAdmin) {
        try {
          const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
          if (userSnap.exists && userSnap.data()?.role === "admin") {
            isAdmin = true;
          }
        } catch {
          // Admin SDK may not have ADC in local/preview environments; proceed to token-scoped Firestore verification
        }
      }

      if (!isAdmin) {
        const dbId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || "(default)";
        const baseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(dbId)}/documents`;

        try {
          const userRes = await fetch(`${baseUrl}/users/${encodeURIComponent(decoded.uid)}`, {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (userRes.ok) {
            const userJson = (await userRes.json()) as { fields?: { role?: { stringValue?: string } } };
            if (userJson.fields?.role?.stringValue === "admin") {
              isAdmin = true;
            }
          }
        } catch {
          // Proceed to rule-scoped probe
        }

        if (!isAdmin) {
          try {
            // Firestore rules strictly enforce isAdmin() on listing chats
            const chatsRes = await fetch(`${baseUrl}/chats?pageSize=1`, {
              headers: { Authorization: `Bearer ${idToken}` },
            });
            if (chatsRes.ok) {
              isAdmin = true;
            }
          } catch {
            // Probe unavailable
          }
        }
      }

      if (!isAdmin) {
        return res.status(403).json({ isAdmin: false, error: "Forbidden" });
      }

      return res.json({ isAdmin: true, uid: decoded.uid, email: tokenEmail });
    } catch (err: any) {
      console.error("[AdminVerify] Token verification failed:", err?.code || err?.message || "unknown");
      return res.status(401).json({ isAdmin: false, error: "Invalid or expired session" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
