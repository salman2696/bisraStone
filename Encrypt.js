require("dotenv").config();
const crypto = require("crypto");

function encryptUsingAES(key, data, autoPadding = true) {
  try {
    let keyBytes = Buffer.from(key, "utf-8");
    if (keyBytes.length > 32) {
      keyBytes = keyBytes.slice(0, 32);
    } else if (keyBytes.length < 32) {
      const temp = Buffer.alloc(32);
      keyBytes.copy(temp, 0, 0, keyBytes.length);
      keyBytes = temp;
    }

    const iv = Buffer.alloc(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", keyBytes, iv);
    cipher.setAutoPadding(autoPadding);

    // Encrypt data
    let dataBytes = Buffer.from(data, "utf-8");

    if (!autoPadding) {
      const paddingLength = 16 - (dataBytes.length % 16);
      const paddedData = Buffer.alloc(dataBytes.length + paddingLength);
      dataBytes.copy(paddedData, 0);
      paddedData.fill(paddingLength, dataBytes.length);
      dataBytes = paddedData;
    }

    let encryptedData = cipher.update(dataBytes, undefined, "base64");
    encryptedData += cipher.final("base64");

    return encryptedData;
  } catch (error) {
    console.error("Encryption Error:", error.message);
    throw error;
  }
}

function decryptAES(key, encryptedBase64) {
  try {
    let keyBytes = Buffer.from(key, "utf-8");
    if (keyBytes.length > 32) {
      keyBytes = keyBytes.slice(0, 32);
    } else if (keyBytes.length < 32) {
      const temp = Buffer.alloc(32);
      keyBytes.copy(temp, 0);
      keyBytes = temp;
    }
    const iv = Buffer.alloc(16);
    const decipher = crypto.createDecipheriv("aes-256-cbc", keyBytes, iv);
    decipher.setAutoPadding(true);
    let decrypted = decipher.update(encryptedBase64, "base64", "utf-8");
    decrypted += decipher.final("utf-8");
    return decrypted.trim(); // Trim whitespace
  } catch (error) {
    console.error("Decryption Error:", error.message);
    throw error;
  }
}

function rsaGetSignature(privKeyData, message) {
  const signer = crypto.createSign("SHA256");
  signer.update(message);
  signer.end();

  const signature = signer.sign({
    key: privKeyData,
    padding: crypto.constants.RSA_PKCS1_PADDING,
  });

  return signature.toString("base64");
}

function rsaGetSignatureOAEP(privKeyData, message) {
  const signer = crypto.createSign("SHA256");
  signer.update(message);
  signer.end();

  const signature = signer.sign({
    key: privKeyData,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
  });

  return signature.toString("base64");
}

function encryptPublicKeyUsingRSA(serverPublicKey, message) {
  const payloadBuffer = Buffer.from(message, "utf-8");
  try {
    const encrypted = crypto.publicEncrypt(
      {
        key: serverPublicKey,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      payloadBuffer
    );
    return encrypted.toString("base64");
  } catch (error) {
    console.error("RSA Encryption Error:", error);
    return null;
  }
}

// Modified OAEP encryption function
function encryptPublicKeyUsingRSA_OAEP(
  serverPublicKey,
  message,
  oaepHash = "sha256"
) {
  try {
    const key = crypto.createPublicKey(serverPublicKey);
    const maxLength = key.asymmetricKeySize / 8 - 42; // OAEP overhead

    if (Buffer.from(message).length > maxLength) {
      throw new Error(`Message too long for RSA-OAEP. Max: ${maxLength} bytes`);
    }

    const encrypted = crypto.publicEncrypt(
      {
        key: key,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: oaepHash,
      },
      Buffer.from(message)
    );
    return encrypted.toString("base64");
  } catch (error) {
    console.error("RSA Encryption Error:", error);
    throw error; // Re-throw to handle in calling code
  }
}

module.exports = {
  rsaGetSignature,
  rsaGetSignatureOAEP,
  encryptPublicKeyUsingRSA,
  encryptPublicKeyUsingRSA_OAEP,
  encryptUsingAES,
  decryptAES,
};
