const express = require("express");
const crypto = require("crypto");
const cors = require("cors");

const app = express();
const port = 3000;

// Allow all domains for demo
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json());

// Storage
const didStorage = new Map();
const credentialStorage = new Map();
const issuedCredentials = new Map(); // For public verification domain

// Generate DID
function generateDID(role = "pemilik") {
  const did = `did:tanah:${crypto.randomBytes(16).toString("hex")}`;
  const keyPair = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const document = {
    "@context": "https://www.w3.org/ns/did/v1",
    id: did,
    verificationMethod: [
      {
        id: `${did}#kunci-1`,
        type: "RsaVerificationKey2018",
        controller: did,
        publicKeyPem: keyPair.publicKey,
      },
    ],
    authentication: [`${did}#kunci-1`],
    role: role,
  };

  return {
    did: did,
    publicKey: keyPair.publicKey,
    privateKey: keyPair.privateKey,
    document: document,
    role: role,
  };
}

// Sign data
function signData(data, privateKey) {
  const sign = crypto.createSign("SHA256");
  sign.update(JSON.stringify(data));
  sign.end();
  return sign.sign(privateKey, "base64");
}

// Verify signature
function verifySignature(data, signature, publicKey) {
  const verify = crypto.createVerify("SHA256");
  verify.update(JSON.stringify(data));
  verify.end();
  return verify.verify(publicKey, signature, "base64");
}

// ==================== DOMAIN 1: REGISTRATION ====================
app.post("/api/pendaftaran/buat-did", (req, res) => {
  try {
    const { role = "pemilik" } = req.body;
    const newDID = generateDID(role);
    didStorage.set(newDID.did, newDID);

    res.json({
      success: true,
      did: newDID.did,
      document: newDID.document,
      privateKey: newDID.privateKey,
      role: newDID.role,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ==================== DOMAIN 2: ISSUANCE ====================
app.post("/api/penerbitan/terbitkan-sertifikat", (req, res) => {
  try {
    const { issuerDid, holderDid, credentialData } = req.body;

    const issuer = didStorage.get(issuerDid);
    const holder = didStorage.get(holderDid);

    if (!issuer || !holder) {
      return res.status(404).json({
        success: false,
        error: "DID BPN atau Pemilik tidak ditemukan",
      });
    }

    if (issuer.role !== "bpn") {
      return res.status(400).json({
        success: false,
        error: "Hanya BPN yang bisa menerbitkan sertifikat tanah",
      });
    }

    // Generate unique certificate number
    const certificateNumber = `ST-${crypto.randomBytes(4).toString("hex").toUpperCase()}-${new Date().getFullYear()}`;

    const credential = {
      "@context": ["https://www.w3.org/2018/credentials/v1", "https://schema.org/"],
      id: `vc:tanah:${crypto.randomBytes(8).toString("hex")}`,
      type: ["VerifiableCredential", "SertifikatTanah"],
      issuer: issuerDid,
      issuanceDate: new Date().toISOString(),
      credentialSubject: {
        id: holderDid,
        jenisSertifikat: "Hak Milik",
        nomorSertifikat: certificateNumber,
        ...credentialData,
      },
    };

    // Sign the credential
    const signature = signData(credential, issuer.privateKey);
    credential.proof = {
      type: "RsaSignature2018",
      created: new Date().toISOString(),
      proofPurpose: "assertionMethod",
      verificationMethod: `${issuerDid}#kunci-1`,
      signature: signature,
    };

    // Store for holder
    if (!credentialStorage.has(holderDid)) {
      credentialStorage.set(holderDid, []);
    }
    credentialStorage.get(holderDid).push(credential);

    // Store for public verification
    issuedCredentials.set(credential.id, credential);

    res.json({
      success: true,
      credential: credential,
      message: `Sertifikat Tanah berhasil diterbitkan untuk ${holderDid}`,
      nomorSertifikat: certificateNumber,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// ==================== DOMAIN 3: PUBLIC VERIFICATION ====================
app.post("/api/verifikasi/cek-validitas", (req, res) => {
  try {
    const { credentialId, holderDid } = req.body;

    // Find credential
    const credential = issuedCredentials.get(credentialId);
    if (!credential) {
      return res.json({
        success: false,
        valid: false,
        message: "Sertifikat tanah tidak ditemukan",
      });
    }

    // Check if credential belongs to claimed holder
    if (credential.credentialSubject.id !== holderDid) {
      return res.json({
        success: false,
        valid: false,
        message: "Sertifikat tanah tidak dimiliki oleh DID ini",
      });
    }

    // Get issuer
    const issuer = didStorage.get(credential.issuer);
    if (!issuer) {
      return res.json({
        success: false,
        valid: false,
        message: "BPN penerbit sertifikat tidak ditemukan",
      });
    }

    // Verify signature
    const proof = credential.proof;
    const credentialWithoutProof = { ...credential };
    delete credentialWithoutProof.proof;

    const isValid = verifySignature(credentialWithoutProof, proof.signature, issuer.publicKey);

    if (isValid) {
      res.json({
        success: true,
        valid: true,
        message: "✅ Sertifikat Tanah VALID dan terverifikasi",
        credential: credential,
        issuer: credential.issuer,
        dataTanah: credential.credentialSubject,
      });
    } else {
      res.json({
        success: true,
        valid: false,
        message: "❌ Sertifikat Tanah TIDAK VALID - tanda tangan tidak cocok",
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Get credentials for verification
app.get("/api/verifikasi/sertifikat/:did", (req, res) => {
  const did = req.params.did;
  const credentials = credentialStorage.get(did) || [];

  res.json({
    success: true,
    sertifikat: credentials.map((c) => ({
      id: c.id,
      jenis: c.credentialSubject.jenisSertifikat,
      nomorSertifikat: c.credentialSubject.nomorSertifikat,
      lokasi: c.credentialSubject.lokasiTanah,
      luas: c.credentialSubject.luasTanah,
      issuer: c.issuer,
      issuanceDate: c.issuanceDate,
    })),
  });
});

// Get all DIDs
app.get("/api/did/list", (req, res) => {
  const { role } = req.query;
  let dids = Array.from(didStorage.values());

  if (role) {
    dids = dids.filter((did) => did.role === role);
  }

  res.json({
    success: true,
    dids: dids.map((did) => ({
      did: did.did,
      role: did.role,
      document: did.document,
    })),
  });
});

// Resolve DID document
app.get("/api/did/resolve/:did", (req, res) => {
  const did = req.params.did;
  const didDocument = didStorage.get(did);

  if (didDocument) {
    res.json({
      success: true,
      document: didDocument.document,
    });
  } else {
    res.status(404).json({
      success: false,
      error: "DID tidak ditemukan",
    });
  }
});

// Search certificates by location
app.get("/api/verifikasi/cari-sertifikat", (req, res) => {
  const { lokasi } = req.query;

  if (!lokasi) {
    return res.status(400).json({
      success: false,
      error: "Parameter lokasi diperlukan",
    });
  }

  const allCertificates = Array.from(issuedCredentials.values());
  const filteredCertificates = allCertificates.filter((cert) => cert.credentialSubject.lokasiTanah?.toLowerCase().includes(lokasi.toLowerCase()));

  res.json({
    success: true,
    hasilPencarian: filteredCertificates.map((cert) => ({
      id: cert.id,
      nomorSertifikat: cert.credentialSubject.nomorSertifikat,
      lokasiTanah: cert.credentialSubject.lokasiTanah,
      luasTanah: cert.credentialSubject.luasTanah,
      pemilik: cert.credentialSubject.id,
      diterbitkan: cert.issuanceDate,
    })),
    total: filteredCertificates.length,
  });
});

app.listen(port, () => {
  console.log(`🚀 Sistem Sertifikat Tanah Digital berjalan di http://localhost:${port}`);
  console.log(`📋 Mendukung 3 Domain: Pendaftaran → Penerbitan → Verifikasi Publik`);
});
