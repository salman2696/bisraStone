const express = require("express");
const { mainOspcbDataSendHandler } = require("./ospcb");

const app = express();
const PORT = process.env.PORT || 3004;

/**
 * Health check route
 */
app.get("/", (req, res) => {
  res.json({
    message: "Server is running",
    time: new Date(),
  });
});

/**
 * API to run OSPCB function manually
 */
app.get("/run-ospcb", async (req, res) => {
  try {
    console.log("🚀 Running OSPCB handler...");

    await mainOspcbDataSendHandler();

    console.log("✅ OSPCB handler completed");

    res.json({
      success: true,
      message: "OSPCB job executed successfully",
    });
  } catch (error) {
    console.error("❌ OSPCB handler failed:", error);

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Start server
 */
app.listen(PORT, () => {
  console.log(`🌍 Server running on http://localhost:${PORT}`);
});
