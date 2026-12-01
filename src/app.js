import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.routes.js';
import taskRoutes from './routes/task.routes.js';
import familyRoutes from './routes/family.routes.js';
import healthRoutes from './routes/health.routes.js';
import workloadRoutes from './routes/workload.routes.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health-check', (req, res) => {
  res.json({ status: 'ok', service: 'personal-life-management-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/family', familyRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/workload', workloadRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

export default app;