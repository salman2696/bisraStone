require("dotenv").config();
const fs = require("fs");
const moment = require("moment");
const path = require("path");
const https = require("https");
const ZipUploader = require("./ZipUploader");
const Encrypt = require("./Encrypt");
const { getDeviceData } = require("./fetchDataService");

const agent = new https.Agent({
  rejectUnauthorized: false,
});

const rsaOspcbKey = fs.readFileSync(
  path.join(__dirname, "ospcb_keys", "ospcb_server_spki.pem"),
  "utf8",
);

const rsaPrivateKey = fs.readFileSync(
  path.join(__dirname, "ospcb_keys", "site_4180_newformat.pem"),
  "utf8",
);

async function mainOspcbDataSendHandler() {
  try {
    // ✅ FETCH FIRST
    const response = await getDeviceData("ENE04809");
    const fetchedData = response.data;

    console.log("Device Data:", fetchedData);

    // ✅ EXTRACT VALUES AFTER FETCH
    const pm25Data =
      fetchedData.find((item) => item.key === "pm2_5").value || 0;
    const soxData = fetchedData.find((item) => item.key === "sox").value || 0;
    const noxData = fetchedData.find((item) => item.key === "nox").value || 0;
    const pm10Data = fetchedData.find((item) => item.key === "pm10").value || 0;
    const coData = fetchedData.find((item) => item.key === "co").value || 0;

    const siteId = "site_4180";
    const monitoringId = "AAQMS_1";
    const key =
      "c2l0ZV80MTgwXnZlcl8xLjBeT1NQQ0JeMjAyNS0xMS0xMS0xNDo1NjoxNg==####";
    const softwareVersionId = "ver1.0";
    const isodate = moment().format("YYYY-MM-DDTHH:mm:ss") + "Z";
    const authDataPlainText = [siteId, softwareVersionId, isodate].join("^");

    let heading = `SITE_ID,SITE_UID,MONITORING_UNIT_ID,ANALYZER_ID,PARAMETER_ID,PARAMETER_NAME,READING,UNIT_ID,DATA_QUALITY_CODE,RAW_READING,UNIX_TIMESTAMP,CALIBRATION_FLAG,MAINTENANCE_FLAG`;

    let fileData = `BIRAMITRAPUR LIMESTONE
    Odisha
    Odisha, India
    India
        1    1
      1251PM10             PM10     analyzer_672          3          0     0
    4180PM10     010.0143499 76.3921148
      1391PM2.5            PM2.5    analyzer_672          3          0     0  
    4180PM2.5    010.0143499 76.3921148
      1351NOx              Nox      analyzer_249          3          0     0  
    4180Nox      010.0143499 76.3921148
      1041CO               CO       analyzer_249          3          0     0  
    4180CO       010.0143499 76.3921148
      1011SO2              SO2      analyzer_249          3          0     0  
    4180SO2      010.0143499 76.3921148
    01 4180    118 7111250 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1   1   0    1
    U  ${pm10Data}
    01 4180    118 7111250 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1   1   0    1
    U  ${pm25Data}
    01 4180    118 7111250 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1   1   0    1
    U  ${noxData}
    01 4180    118 7111250 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1   1   0    1
    U  ${coData}
    01 4180    118 7111250 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1   1   0    1
    U  ${soxData}`;

    const ts = moment().format("YYYYMMDDHHmmss");
    const encryptedData = Encrypt.encryptUsingAES(key, fileData);
    const DataFolderName = [siteId, monitoringId, ts].join("_");

    const Signature = Encrypt.rsaGetSignature(rsaPrivateKey, authDataPlainText);
    const authorizationData = Encrypt.encryptPublicKeyUsingRSA(
      rsaOspcbKey,
      authDataPlainText,
    );

    const headers = {
      siteId: siteId,
      Timestamp: isodate,
      Authorization: ["Basic", authorizationData].join(" "),
      Signature: Signature,
    };

    console.log("Headers =======>", headers);

    const files = [
      { fileName: "metadata.dat", content: heading },
      { fileName: DataFolderName + ".dat", content: encryptedData },
    ];

    const decrypted = Encrypt.decryptAES(key, encryptedData);
    console.log("Encrypted data:", encryptedData);
    console.log("Decrypted data:", decrypted);

    const forwarder = async (files, DataFolderName, url, headers) => {
      const zipUploader = new ZipUploader(DataFolderName, url, headers);
      await zipUploader.createZip(files);
      await zipUploader.sendZipAsFormData(DataFolderName + ".zip", agent);
      await zipUploader.deleteZipFile(DataFolderName + ".zip");
    };

    forwarder(
      files,
      DataFolderName,
      "https://ospcb-rtdas.com/OSPCBRTDASServer/realtimeUpload",
      headers,
    );
    return true;
  } catch (err) {
    console.error("Main error:", err.message);
    return err;
  }
}

module.exports = { mainOspcbDataSendHandler };
