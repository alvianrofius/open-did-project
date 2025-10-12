const API_BASE = "http://localhost:3000/api";

function showAlert(message, type = "success") {
  const alert = document.getElementById("alert");
  alert.textContent = message;
  alert.className = `alert alert-${type}`;
  alert.style.display = "block";

  setTimeout(() => {
    alert.style.display = "none";
  }, 5000);
}

// Tahap 1: Pendaftaran DID
async function createDID() {
  try {
    const role = document.getElementById("didRole").value;

    const response = await fetch(`${API_BASE}/pendaftaran/buat-did`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    });

    const result = await response.json();

    if (result.success) {
      const resultDiv = document.getElementById("createResult");
      resultDiv.innerHTML = `
                <div class="result-content">
                    <strong>✅ DID ${getRoleName(result.role)} Berhasil Dibuat!</strong>
                    <div class="result-field">
                        <label>DID:</label>
                        <div class="code-block">${result.did}</div>
                    </div>
                    <div class="result-field">
                        <label>Peran:</label>
                        <div>${getRoleName(result.role)}</div>
                    </div>
                    <div class="result-field">
                        <label>Private Key:</label>
                        <div class="code-block">${result.privateKey.substring(0, 60)}...</div>
                    </div>
                    <div class="result-field">
                        <label>DID Document:</label>
                        <pre class="code-block">${JSON.stringify(result.document, null, 2)}</pre>
                    </div>
                </div>
            `;
      resultDiv.style.display = "block";
      showAlert(`DID ${getRoleName(result.role)} berhasil dibuat!`);

      // Refresh the DID list
      listDIDs();
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    showAlert(`Error creating DID: ${error.message}`, "error");
  }
}

// Tahap 2: Penerbitan Sertifikat Tanah
async function issueCertificate() {
  try {
    const issuerDid = document.getElementById("issuerDid").value.trim();
    const holderDid = document.getElementById("holderDid").value.trim();

    // Data spesifik sertifikat tanah
    const lokasiTanah = document.getElementById("lokasiTanah").value.trim();
    const luasTanah = document.getElementById("luasTanah").value;
    const jenisHak = document.getElementById("jenisHak").value;

    if (!issuerDid || !holderDid || !lokasiTanah || !luasTanah) {
      throw new Error("Semua field wajib harus diisi");
    }

    const credentialData = {
      jenisSertifikat: jenisHak,
      lokasiTanah: lokasiTanah,
      luasTanah: `${luasTanah} m²`,
      status: "Aktif",
      tanggalTerbit: new Date().toISOString().split("T")[0],
    };

    const response = await fetch(`${API_BASE}/penerbitan/terbitkan-sertifikat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        issuerDid,
        holderDid,
        credentialData,
      }),
    });

    const result = await response.json();

    if (result.success) {
      const resultDiv = document.getElementById("issueResult");
      resultDiv.innerHTML = `
                <div class="result-content">
                    <strong>✅ ${result.message}</strong>
                    <div class="certificate-preview">
                        <div class="certificate-header">
                            <h3>🏠 Sertifikat Tanah Digital</h3>
                            <strong>Nomor: ${result.nomorSertifikat}</strong>
                        </div>
                        <div class="certificate-details">
                            <div class="detail-row">
                                <span class="detail-label">Pemilik:</span>
                                <span class="detail-value">${holderDid}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Lokasi:</span>
                                <span class="detail-value">${lokasiTanah}</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Luas:</span>
                                <span class="detail-value">${luasTanah} m²</span>
                            </div>
                            <div class="detail-row">
                                <span class="detail-label">Jenis Hak:</span>
                                <span class="detail-value">${jenisHak}</span>
                            </div>
                        </div>
                    </div>
                    <div class="result-field">
                        <label>Verifiable Credential:</label>
                        <pre class="code-block">${JSON.stringify(result.credential, null, 2)}</pre>
                    </div>
                    <div class="result-field">
                        <label>ID Sertifikat untuk Verifikasi:</label>
                        <div class="code-block">${result.credential.id}</div>
                        <small>Gunakan ID ini untuk verifikasi di Domain 3</small>
                    </div>
                </div>
            `;
      resultDiv.style.display = "block";
      showAlert(result.message);
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    showAlert(`Error issuing certificate: ${error.message}`, "error");
  }
}

// Tahap 3: Verifikasi Sertifikat Tanah
async function verifyCertificate() {
  try {
    const credentialId = document.getElementById("credentialId").value.trim();
    const holderDid = document.getElementById("holderDidVerify").value.trim();

    if (!credentialId || !holderDid) {
      throw new Error("ID Sertifikat dan DID Pemilik harus diisi");
    }

    const response = await fetch(`${API_BASE}/verifikasi/cek-validitas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        credentialId,
        holderDid,
      }),
    });

    const result = await response.json();

    if (result.success) {
      const resultDiv = document.getElementById("verifyResult");

      if (result.valid) {
        resultDiv.innerHTML = `
                    <div class="result-content">
                        <strong>✅ ${result.message}</strong>
                        <div class="certificate-preview verification-valid">
                            <div class="certificate-header">
                                <h3>🏠 Sertifikat Tanah Terverifikasi</h3>
                                <strong>Nomor: ${result.dataTanah.nomorSertifikat}</strong>
                            </div>
                            <div class="certificate-details">
                                <div class="detail-row">
                                    <span class="detail-label">Pemilik:</span>
                                    <span class="detail-value">${result.dataTanah.id}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Lokasi:</span>
                                    <span class="detail-value">${result.dataTanah.lokasiTanah}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Luas:</span>
                                    <span class="detail-value">${result.dataTanah.luasTanah}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Jenis Hak:</span>
                                    <span class="detail-value">${result.dataTanah.jenisSertifikat}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Status:</span>
                                    <span class="detail-value">${result.dataTanah.status}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Diterbitkan:</span>
                                    <span class="detail-value">${new Date(result.credential.issuanceDate).toLocaleDateString("id-ID")}</span>
                                </div>
                            </div>
                        </div>
                        <div class="result-field">
                            <label>Detail Verifikasi:</label>
                            <div class="verification-details">
                                <div class="verification-item success">
                                    <span class="verification-icon">✅</span>
                                    <span class="verification-text">Tanda tangan digital BPN valid</span>
                                </div>
                                <div class="verification-item success">
                                    <span class="verification-icon">✅</span>
                                    <span class="verification-text">Kepemilikan sertifikat terkonfirmasi</span>
                                </div>
                                <div class="verification-item success">
                                    <span class="verification-icon">✅</span>
                                    <span class="verification-text">Sertifikat tercatat dalam sistem</span>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
        showAlert("Sertifikat Tanah VALID dan terverifikasi!");
      } else {
        resultDiv.innerHTML = `
                    <div class="result-content">
                        <strong>❌ ${result.message}</strong>
                        <div class="verification-details">
                            <div class="verification-item error">
                                <span class="verification-icon">❌</span>
                                <span class="verification-text">Sertifikat tidak valid atau mungkin dipalsukan</span>
                            </div>
                        </div>
                    </div>
                `;
        showAlert("Sertifikat Tanah TIDAK VALID!", "error");
      }
      resultDiv.style.display = "block";
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    showAlert(`Error verifying certificate: ${error.message}`, "error");
  }
}

// Lihat sertifikat milik DID tertentu
async function viewMyCertificates() {
  try {
    const holderDid = document.getElementById("holderDidVerify").value.trim();

    if (!holderDid) {
      throw new Error("DID Pemilik harus diisi");
    }

    const response = await fetch(`${API_BASE}/verifikasi/sertifikat/${holderDid}`);
    const result = await response.json();

    const resultDiv = document.getElementById("myCertificates");

    if (result.success) {
      if (result.sertifikat.length > 0) {
        const certificatesHTML = result.sertifikat
          .map(
            (cert) => `
          <div class="certificate-item">
            <div class="certificate-header">
              <h4>🏠 Sertifikat Tanah</h4>
              <strong>${cert.nomorSertifikat}</strong>
            </div>
            <div class="certificate-details">
              <div class="detail-row">
                <span class="detail-label">Lokasi:</span>
                <span class="detail-value">${cert.lokasi}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Luas:</span>
                <span class="detail-value">${cert.luas}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Jenis:</span>
                <span class="detail-value">${cert.jenis}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Diterbitkan:</span>
                <span class="detail-value">${new Date(cert.issuanceDate).toLocaleDateString("id-ID")}</span>
              </div>
            </div>
            <div class="certificate-actions">
              <button class="btn btn-small" onclick="useCertificateForVerification('${cert.id}', '${holderDid}')">
                Gunakan untuk Verifikasi
              </button>
            </div>
          </div>
        `
          )
          .join("");

        resultDiv.innerHTML = `
          <div class="result-content">
            <strong>📋 Sertifikat Tanah Milik ${holderDid}</strong>
            ${certificatesHTML}
          </div>
        `;
      } else {
        resultDiv.innerHTML = `
          <div class="result-content">
            <strong>📭 Tidak ada sertifikat ditemukan</strong>
            <p>DID ini belum memiliki sertifikat tanah.</p>
            <p>Hubungi BPN untuk menerbitkan sertifikat.</p>
          </div>
        `;
      }
      resultDiv.style.display = "block";
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    showAlert(`Error loading certificates: ${error.message}`, "error");
  }
}

// Pencarian sertifikat berdasarkan lokasi
async function searchCertificates() {
  try {
    const lokasi = document.getElementById("pencarianLokasi").value.trim();

    if (!lokasi) {
      throw new Error("Lokasi pencarian harus diisi");
    }

    const response = await fetch(`${API_BASE}/verifikasi/cari-sertifikat?lokasi=${encodeURIComponent(lokasi)}`);
    const result = await response.json();

    const resultDiv = document.getElementById("searchResult");

    if (result.success) {
      if (result.total > 0) {
        const resultsHTML = result.hasilPencarian
          .map(
            (cert) => `
          <div class="search-result-item">
            <div class="search-result-header">
              <h4>🏠 ${cert.lokasiTanah}</h4>
              <span class="certificate-number">${cert.nomorSertifikat}</span>
            </div>
            <div class="search-result-details">
              <div class="detail-row">
                <span class="detail-label">Luas:</span>
                <span class="detail-value">${cert.luasTanah}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Pemilik:</span>
                <span class="detail-value">${cert.pemilik}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Diterbitkan:</span>
                <span class="detail-value">${new Date(cert.diterbitkan).toLocaleDateString("id-ID")}</span>
              </div>
            </div>
            <div class="search-result-actions">
              <small>ID: ${cert.id}</small>
              <button class="btn btn-small" onclick="useCertificateForVerification('${cert.id}', '${cert.pemilik}')">
                Verifikasi
              </button>
            </div>
          </div>
        `
          )
          .join("");

        resultDiv.innerHTML = `
          <div class="result-content">
            <strong>🔍 Hasil Pencarian untuk "${lokasi}"</strong>
            <p class="search-summary">Ditemukan ${result.total} sertifikat</p>
            ${resultsHTML}
          </div>
        `;
      } else {
        resultDiv.innerHTML = `
          <div class="result-content">
            <strong>🔍 Hasil Pencarian untuk "${lokasi}"</strong>
            <p>Tidak ditemukan sertifikat di lokasi tersebut.</p>
          </div>
        `;
      }
      resultDiv.style.display = "block";
    } else {
      throw new Error(result.error);
    }
  } catch (error) {
    showAlert(`Error searching certificates: ${error.message}`, "error");
  }
}

// Helper function untuk menggunakan sertifikat di form verifikasi
function useCertificateForVerification(certificateId, holderDid) {
  document.getElementById("credentialId").value = certificateId;
  document.getElementById("holderDidVerify").value = holderDid;
  showAlert(`Sertifikat ${certificateId} telah dimasukkan ke form verifikasi`);
}

// List all DIDs
async function listDIDs(role = null) {
  try {
    let url = `${API_BASE}/did/list`;
    if (role) {
      url += `?role=${role}`;
    }

    const response = await fetch(url);
    const result = await response.json();

    const didListItems = document.getElementById("didListItems");

    if (result.success && result.dids.length > 0) {
      didListItems.innerHTML = result.dids
        .map(
          (did) => `
                <li class="did-item">
                    <span class="did-text">${did.did}</span>
                    <span class="did-role ${"role-" + did.role}">${getRoleName(did.role)}</span>
                    <div class="action-buttons">
                        <button class="btn btn-view" onclick="useDID('${did.did}', '${did.role}')">Gunakan</button>
                    </div>
                </li>
            `
        )
        .join("");
    } else {
      didListItems.innerHTML = '<li class="no-dids">Tidak ada DIDs ditemukan. Buat DID pertama Anda!</li>';
    }
  } catch (error) {
    showAlert(`Error listing DIDs: ${error.message}`, "error");
  }
}

// List DIDs by role
async function listDIDsByRole(role) {
  await listDIDs(role);
}

// Use DID in forms
function useDID(did, role) {
  if (role === "bpn") {
    document.getElementById("issuerDid").value = did;
  } else {
    document.getElementById("holderDid").value = did;
    document.getElementById("holderDidVerify").value = did;
  }
  showAlert(`DID ${did} telah dimasukkan ke form`);
}

// Helper function
function getRoleName(role) {
  const roles = {
    pemilik: "👤 Pemilik Tanah",
    bpn: "🏛️ BPN",
  };
  return roles[role] || role;
}

// Load DIDs when page loads
document.addEventListener("DOMContentLoaded", listDIDs);

// Additional CSS styles untuk komponen sertifikat
const additionalStyles = `
  .certificate-preview {
    background: linear-gradient(135deg, #e8f5e8 0%, #c8e6c9 100%);
    border: 2px solid #2e7d32;
    border-radius: 10px;
    padding: 20px;
    margin: 15px 0;
    position: relative;
  }

  .certificate-preview::before {
    content: "🏠";
    position: absolute;
    top: 20px;
    right: 20px;
    font-size: 2rem;
  }

  .certificate-header {
    border-bottom: 2px solid #2e7d32;
    padding-bottom: 10px;
    margin-bottom: 15px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .certificate-header h3 {
    margin: 0;
    color: #2e7d32;
  }

  .certificate-details {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .detail-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .detail-label {
    font-weight: 600;
    color: #2e7d32;
    min-width: 120px;
  }

  .detail-value {
    flex: 1;
    text-align: right;
  }

  .verification-valid {
    border-left: 5px solid #28a745;
    background: #d4edda;
  }

  .verification-details {
    margin-top: 15px;
  }

  .verification-item {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    padding: 8px;
    border-radius: 5px;
  }

  .verification-item.success {
    background: #d4edda;
    color: #155724;
  }

  .verification-item.error {
    background: #f8d7da;
    color: #721c24;
  }

  .verification-icon {
    margin-right: 10px;
    font-size: 1.2rem;
  }

  .certificate-item {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 15px;
  }

  .certificate-actions {
    margin-top: 10px;
    text-align: right;
  }

  .btn-small {
    padding: 6px 12px;
    font-size: 0.8rem;
  }

  .search-result-item {
    background: #e3f2fd;
    border: 1px solid #2196f3;
    border-radius: 8px;
    padding: 15px;
    margin-bottom: 10px;
  }

  .search-result-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }

  .search-result-header h4 {
    margin: 0;
    color: #1976d2;
  }

  .certificate-number {
    background: #1976d2;
    color: white;
    padding: 2px 8px;
    border-radius: 12px;
    font-size: 0.8rem;
  }

  .search-result-details {
    margin-bottom: 10px;
  }

  .search-result-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.8rem;
  }

  .search-summary {
    color: #666;
    margin-bottom: 15px;
  }
`;

// Inject additional styles
const styleSheet = document.createElement("style");
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);
