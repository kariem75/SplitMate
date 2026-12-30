import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { getFirebaseInitError, initFirebaseAdmin, isFirebaseReady } from './config/firebase.js';
import { activityLogsRouter } from './routes/activityLogs.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { billsRouter } from './routes/bills.js';
import { debtsRouter } from './routes/debts.js';
import { groupsRouter } from './routes/groups.js';
import { notificationsRouter } from './routes/notifications.js';

initFirebaseAdmin();

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'splitmate-server',
    firebaseReady: isFirebaseReady(),
    firebaseNote: getFirebaseInitError(),
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here'
    ),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/bills', billsRouter);
app.use('/api/debts', debtsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/activity-logs', activityLogsRouter);
app.use('/api/admin', adminRouter);

app.listen(port, '0.0.0.0', () => {
  console.log(`[SplitMate Server] Listening on http://0.0.0.0:${port}`);
});
