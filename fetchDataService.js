require("dotenv").config();
const https = require("https");
const { URL } = require("url");

// ===============================
// 🔐 Token Cache
// ===============================
let cachedToken = null;
let tokenExpiry = null;
let loginPromise = null;

// ===============================
// 🛠 HTTPS REQUEST HELPER
// ===============================
const httpsRequest = (urlString, options = {}, body = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString);

    const requestOptions = {
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      method: options.method || "GET",
      headers: options.headers || {},
    };

    const req = https.request(requestOptions, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        resolve({
          status: res.statusCode,
          ok: res.statusCode >= 200 && res.statusCode < 300,
          text: () => Promise.resolve(data),
        });
      });
    });

    req.on("error", (err) => {
      reject(err);
    });

    if (body) {
      req.write(body);
    }

    req.end();
  });
};

// ===============================
// 🔑 LOGIN FUNCTION
// ===============================
const login = async () => {
  if (cachedToken && tokenExpiry && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  if (loginPromise) {
    return loginPromise;
  }

  loginPromise = (async () => {
    try {
      if (!process.env.ENGGENV_BASE_URL) {
        throw new Error("ENGGENV_BASE_URL is not defined in .env");
      }

      const response = await httpsRequest(
        `${process.env.ENGGENV_BASE_URL}/user/login`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "curl/7.81.0",
            Accept: "*/*",
          },
        },
        JSON.stringify({
          email: process.env.ENGGENV_EMAIL,
          password: process.env.ENGGENV_PASSWORD,
        })
      );

      const text = await response.text();

      if (!response.ok) {
        throw new Error(`Login failed (${response.status}): ${text}`);
      }

      const data = JSON.parse(text);

      if (!data.token) {
        throw new Error("Token not found in login response");
      }

      tokenExpiry = Date.now() + 59 * 60 * 1000;
      cachedToken = data.token;

      console.log("✅ Authenticated successfully");

      return cachedToken;
    } catch (err) {
      cachedToken = null;
      tokenExpiry = null;
      throw err;
    } finally {
      loginPromise = null;
    }
  })();

  return loginPromise;
};

// ===============================
// 📡 GET DEVICE DATA
// ===============================
const getDeviceData = async (deviceId) => {
  if (!deviceId) {
    throw new Error("Device ID is required");
  }

  try {
    const token = await login();

    const response = await httpsRequest(
      `${process.env.ENGGENV_BASE_URL}/data?deviceId=${deviceId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "curl/7.81.0",
          Accept: "*/*",
        },
      }
    );

    const text = await response.text();

    if (!response.ok) {
      throw new Error(`Device fetch failed (${response.status}): ${text}`);
    }

    let jsonData;
    try {
      jsonData = JSON.parse(text);
    } catch {
      throw new Error("Invalid JSON response from API");
    }

    return jsonData;
  } catch (err) {
    console.error("❌ getDeviceData error:", err.message);
    throw err;
  }
};

module.exports = { getDeviceData };
