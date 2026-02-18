require("dotenv").config();
const fs = require("fs");
const path = require("path");
const https = require("https");
const { URL } = require("url");
const archiver = require("archiver");
const FormData = require("form-data");

class ZipUploader {
  constructor(folderName, serverUrl, headers = {}) {
    this.folderName = folderName;
    this.serverUrl = serverUrl;
    this.headers = headers;

    // ✅ Absolute path to ospcb folder (where this file exists)
    this.baseDir = __dirname;

    // Ensure ospcb folder exists
    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  // ===============================
  // Create CSV files inside ospcb
  // ===============================
  async createCsvFiles(files) {
    try {
      const folderPath = path.join(this.baseDir, this.folderName);

      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }

      for (const file of files) {
        const filePath = path.join(folderPath, file.fileName);
        await fs.promises.writeFile(filePath, file.content, "utf8");
        console.log(`Created file: ${filePath}`);
      }
    } catch (err) {
      console.error("Error creating CSV files:", err);
    }
  }

  // ===============================
  // Create ZIP inside ospcb
  // ===============================
  async createZip(files) {
    return new Promise((resolve, reject) => {
      const zipPath = path.join(this.baseDir, `${this.folderName}.zip`);
      fs.appendFile(
        path.join(__dirname, "ospcb-logs.txt"),
        `[${new Date().toISOString()}] Creating ZIP file: ${zipPath}\n`,
        (err) => {
          if (err) {
            console.error("Failed to write log file:", err.message);
          }
        },
      );
      const output = fs.createWriteStream(zipPath);
      const archive = archiver("zip", { zlib: { level: 9 } });

      output.on("close", () => resolve(zipPath));
      archive.on("error", (err) => reject(err));

      archive.pipe(output);

      files.forEach(({ fileName, content }) => {
        archive.append(content, { name: fileName });
      });

      archive.finalize();
    });
  }

  // ===============================
  // Delete ZIP inside ospcb
  // ===============================
  async deleteZipFile(fileName) {
    const filePath = path.join(this.baseDir, fileName);
    try {
      fs.appendFile(
        path.join(__dirname, "ospcb-logs.txt"),
        `[${new Date().toISOString()}] Deleting file: ${filePath}\n`,
        (err) => {
          if (err) {
            console.error("Failed to write log file:", err.message);
          }
        },
      );
      await fs.promises.unlink(filePath);
      console.log(`File deleted successfully: ${filePath}`);
    } catch (err) {
      console.error(`Error deleting file: ${filePath}`);
      console.error(err.message);
    }
  }

  // ===============================
  // Send ZIP from ospcb
  // ===============================
  async sendZipAsFormData(fileName, agent = null) {
    try {
      const zipPath = path.join(this.baseDir, fileName);
      fs.appendFile(
        path.join(__dirname, "ospcb-logs.txt"),
        `[${new Date().toISOString()}] Sending file: ${zipPath}\n`,
        (err) => {
          if (err) {
            console.error("Failed to write log file:", err.message);
          }
        },
      );

      const form = new FormData();
      form.append("file", fs.createReadStream(zipPath));

      const urlObj = new URL(this.serverUrl);

      const options = {
        method: "POST",
        hostname: urlObj.hostname,
        port: urlObj.port || 443,
        path: urlObj.pathname + urlObj.search,
        headers: {
          ...this.headers,
          ...form.getHeaders(),
        },
        agent: agent || undefined,
      };

      fs.appendFile(
        path.join(__dirname, "ospcb-logs.txt"),
        `Prepared request options: ${JSON.stringify(options)}\n`,
        (err) => {
          if (err) {
            console.error("Failed to write log file:", err.message);
          }
        },
      );

      await new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
          let data = "";

          res.on("data", (chunk) => {
            data += chunk;
          });

          res.on("end", () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              // console.log("Server Response:", data);
              fs.appendFile(
                path.join(__dirname, "ospcb-logs.txt"),
                `[${new Date().toISOString()}] Upload successful: ${res.statusCode} ${data}\n`,
                (err) => {
                  if (err) {
                    console.error("Failed to write log file:", err.message);
                  }
                },
              );

              resolve();
            } else {
              fs.appendFile(
                path.join(__dirname, "ospcb-logs.txt"),
                `[${new Date().toISOString()}] Upload failed: ${res.statusCode} ${data}\n`,
                (err) => {
                  if (err) {
                    console.error("Failed to write log file:", err.message);
                  }
                },
              );
              reject(new Error(`Upload failed: ${res.statusCode} ${data}`));
            }
          });
        });
        req.on("error", reject);

        form.pipe(req);
      });
    } catch (error) {
      fs.appendFile(
        path.join(__dirname, "ospcb-logs.txt"),
        `[${new Date().toISOString()}] Error sending zip file: ${error.stack || error.message}\n\n`,
        (err) => {
          if (err) {
            console.error("Failed to write log file:", err.message);
          }
        },
      );
      console.error("Error sending zip file:", error.message);
    }
  }
}

module.exports = ZipUploader;
