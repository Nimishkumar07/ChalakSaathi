import dotenv from 'dotenv';
dotenv.config();

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/chalaksaathi',
  nodeEnv: process.env.NODE_ENV || 'development',
  demoMode: process.env.DEMO_MODE !== 'false',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  sttProvider: process.env.STT_PROVIDER || 'browser',
  ttsProvider: process.env.TTS_PROVIDER || 'browser',
  sarvamApiKey: process.env.SARVAM_API_KEY || '',
  sarvamSttModel: process.env.SARVAM_STT_MODEL || 'saaras:v4',
  sarvamSttLanguage: process.env.SARVAM_STT_LANGUAGE || 'hi-IN',
  sarvamSttMode: process.env.SARVAM_STT_MODE || 'transcribe',
  sarvamTtsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v4-flash',
  sarvamTtsLanguage: process.env.SARVAM_TTS_LANGUAGE || 'hi-IN',
  // Official v4 Hindi conversational catalog, checked November 30, 2026.
  sarvamTtsSpeaker: process.env.SARVAM_TTS_SPEAKER || 'aayan_hi_conversational',
  sarvamTtsPace: Number(process.env.SARVAM_TTS_PACE || 0.95),
  sarvamAllowedWorkspaces: (process.env.SARVAM_ALLOWED_WORKSPACES || '').split(',').map(x => x.trim()).filter(Boolean),
  sarvamGlobalBudgetPaise: Number(process.env.SARVAM_GLOBAL_BUDGET_PAISE || 0),
};

export default config;
