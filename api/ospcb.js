import { mainOspcbDataSendHandler } from "../ospcb";

export default async function handler(req, res) {
  try {
    console.log("🚀 Running OSPCB handler:", new Date().toISOString());

    await mainOspcbDataSendHandler();

    console.log("✅ OSPCB handler completed");

    return res.status(200).json({
      success: true,
      message: "OSPCB job executed",
    });
  } catch (error) {
    console.error("❌ OSPCB job failed:", error);

    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
