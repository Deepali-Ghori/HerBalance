import { analyzeWorkload } from '../services/workloadEngine.js';
import { generateAssistantResponse } from '../services/aiservice.js';

export const getWorkloadReport = async (req, res) => {
  try {
    const days = Number(req.query.days) || 7;
    const report = await analyzeWorkload(req.user, days);
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const askAssistant = async (req, res) => {
  try {
    const { message, date } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Please enter a prompt or question' });
    }

    const response = await generateAssistantResponse({
      user: req.user,
      message,
      date,
    });

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};