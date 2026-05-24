const FOCUS_TIME = 25 * 60; 
const BREAK_TIME = 5 * 60;

let timeLeft = FOCUS_TIME;
let timerId = null;
let isRunning = false;
let currentMode = 'focus'; 

// Pengaturan default user
let currentVolume = 0.8; // Skala 0.0 sampai 1.0
let selectedSound = 'default';
let customAudioUrl = null;

// Elemen DOM Utama
const timerDisplay = document.getElementById('timer');
const startBtn = document.getElementById('btn-start');
const focusBtn = document.getElementById('btn-focus');
const breakBtn = document.getElementById('btn-break');
const statusMessage = document.getElementById('status-message');
const body = document.body;

// Elemen DOM Modal Settings
const settingsModal = document.getElementById('settings-modal');
const btnSettings = document.getElementById('btn-settings');
const closeSettings = document.getElementById('close-settings');
const themeLightBtn = document.getElementById('theme-light-btn');
const themeDarkBtn = document.getElementById('theme-dark-btn');
const alarmSoundSelect = document.getElementById('alarm-sound-select');
const customAudioFile = document.getElementById('custom-audio-file');
const customAudioName = document.getElementById('custom-audio-name');
const volumeSlider = document.getElementById('volume-slider');
const volumeVal = document.getElementById('volume-val');
const btnRequestNotif = document.getElementById('btn-request-notif');
const hiddenAudioPlayer = document.getElementById('hidden-audio-player');

// Elemen DOM Pop-up Alert Custom
const alertModal = document.getElementById('alert-modal');
const alertTitle = document.getElementById('alert-title');
const alertText = document.getElementById('alert-text');
const btnAlertClose = document.getElementById('btn-alert-close');

// ==========================================
// FUNGSI UTAMA AUDIO, NOTIFIKASI, & GETAR
// ==========================================

// Fungsi Pembuat Suara Alarm Sintetis Internal (Default Beep & Bell)
function playSynthesizedAlarm(type, volume) {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
    gainNode.connect(audioCtx.destination);

    if (type === 'default') {
        // Efek Beep Dua Kali
        [0, 200].forEach((delay) => {
            setTimeout(() => {
                let osc = audioCtx.createOscillator();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(880, audioCtx.currentTime);
                osc.connect(gainNode);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.3);
            }, delay);
        });
    } else if (type === 'bell') {
        // Efek Lonceng Digital Ding-Dong
        let osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        osc.connect(gainNode);
        osc.start();
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
        osc.stop(audioCtx.currentTime + 0.8);
    }
}

// Fungsi Memainkan Alarm Utama
function triggerAlarm() {
    // 1. Jalankan Suara (Sintetis atau Custom Upload)
    if (selectedSound === 'custom' && customAudioUrl) {
        hiddenAudioPlayer.volume = currentVolume;
        hiddenAudioPlayer.play().catch(err => console.log("Audio play blocked:", err));
    } else {
        playSynthesizedAlarm(selectedSound, currentVolume);
    }

    // 2. Jalankan Getar Ponsel (Jika didukung perangkat)
    if ('vibrate' in navigator) {
        // Pola getar: Getar 500ms, Jeda 250ms, Getar 500ms
        navigator.vibrate([500, 250, 500]);
    }

    // 3. Tampilkan Pop-up Custom Alert ke Layar
    showCustomAlert();
}

// Fungsi Mengirim Informasi Notifikasi Desktop Menjelang Alarm Selesai
function sendApproachingNotification() {
    if (Notification.permission === 'granted') {
        new Notification("Restify Info", {
            body: `Alarm akan datang! Sisa waktu 10 detik lagi menuju sesi ${currentMode === 'focus' ? 'Istirahat' : 'Fokus'}.`,
            icon: 'https://cdn-icons-png.freepik.com/256/10456/10456121.png'
        });
    }
}

// Fungsi Push Notifikasi Selesai Akhir
function sendFinalNotification() {
    if (Notification.permission === 'granted') {
        const title = currentMode === 'focus' ? 'Focus Session Done!' : 'Break Time Over!';
        const message = currentMode === 'focus' ? 'Kerja bagus! Waktunya beristirahat sejenak.' : 'Istirahat selesai! Mari kembali fokus.';
        new Notification(title, { body: message });
    }
}

// ==========================================
// LOGIKA RUNTIME TIMER
// ==========================================

function updateDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const formattedTime = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    timerDisplay.textContent = formattedTime;
    document.title = `(${formattedTime}) PomoRest`;
}

function step() {
    if (timeLeft > 0) {
        timeLeft--;
        updateDisplay();

        // Pemicu Notifikasi Pendahulu (Kunci Fitur: Beritahu info alarm yang akan datang h-10 detik)
        if (timeLeft === 10) {
            sendApproachingNotification();
        }
    } else {
        clearInterval(timerId);
        isRunning = false;
        startBtn.textContent = 'START';
        
        sendFinalNotification();
        triggerAlarm(); // Pemicu alarm bunyi, getar, dan pop-up
    }
}

function toggleTimer() {
    if (isRunning) {
        clearInterval(timerId);
        startBtn.textContent = 'START';
    } else {
        timerId = setInterval(step, 1000);
        startBtn.textContent = 'PAUSE';
    }
    isRunning = !isRunning;
}

function switchMode(mode) {
    clearInterval(timerId);
    isRunning = false;
    currentMode = mode;
    startBtn.textContent = 'START';

    if (mode === 'focus') {
        timeLeft = customFocusMinutes * 60;
        focusBtn.classList.add('active');
        breakBtn.classList.remove('active');
        body.classList.remove('break-mode');
        statusMessage.textContent = 'Time to Focus!';
    } else {
        timeLeft = customBreakMinutes * 60;
        breakBtn.classList.add('active');
        focusBtn.classList.remove('active');
        body.classList.add('break-mode');
        statusMessage.textContent = 'Take a break. Stretch your body!';
    }
    updateDisplay();
}

// ==========================================
// KONTROL POP-UP ALERT & MODAL SETTINGS
// ==========================================

function showCustomAlert() {
    if (currentMode === 'focus') {
        alertTitle.textContent = "Focus Completed!";
        alertText.textContent = "Sesi fokus selesai. Silakan regangkan otot dan istirahat selama 5 menit!";
    } else {
        alertTitle.textContent = "Break Time Ended!";
        alertText.textContent = "Waktu istirahat habis. Siap untuk kembali produktif?";
    }
    alertModal.style.display = 'flex';
}

btnAlertClose.addEventListener('click', () => {
    alertModal.style.display = 'none';
    // Berhenti paksa audio kustom jika masih menyala ketika pop-up ditutup
    hiddenAudioPlayer.pause();
    hiddenAudioPlayer.currentTime = 0;
    
    // Otomatis oper alur mode setelah user klik OK
    if (currentMode === 'focus') {
        switchMode('break');
    } else {
        switchMode('focus');
    }
});

// Buka/Tutup Modal Pengaturan
btnSettings.addEventListener('click', () => settingsModal.style.display = 'flex');
closeSettings.addEventListener('click', () => settingsModal.style.display = 'none');
window.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.style.display = 'none';
});

// ==========================================
// FITUR SETTING: TEMA, AUDIO, VOLUME, NOTIF
// ==========================================

// Ubah Warna Tema (Terang / Gelap)
themeLightBtn.addEventListener('click', () => {
    body.className = 'theme-light';
    themeLightBtn.classList.add('active');
    themeDarkBtn.classList.remove('active');
});
themeDarkBtn.addEventListener('click', () => {
    body.className = 'theme-dark';
    themeDarkBtn.classList.add('active');
    themeLightBtn.classList.remove('active');
});

// Pengaturan Pilihan Alarm Suara
alarmSoundSelect.addEventListener('change', (e) => {
    selectedSound = e.target.value;
    if (selectedSound === 'custom') {
        customAudioFile.style.display = 'block';
    } else {
        customAudioFile.style.style = 'none';
        customAudioFile.style.display = 'none';
    }
});

// Membaca Input File Audio Sendiri dari User
customAudioFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        customAudioUrl = URL.createObjectURL(file);
        hiddenAudioPlayer.src = customAudioUrl;
        customAudioName.textContent = `🎵 Terpilih: ${file.name}`;
    }
});

// Mengatur Volume Jalur Slider
volumeSlider.addEventListener('input', (e) => {
    const volPercent = e.target.value;
    volumeVal.textContent = `${volPercent}%`;
    currentVolume = volPercent / 100;
});

// Request Akses Notifikasi Browser
btnRequestNotif.addEventListener('click', () => {
    Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
            btnRequestNotif.textContent = 'Notification Enabled ✓';
            btnRequestNotif.disabled = true;
        } else {
            alert('Akses notifikasi ditolak oleh pengguna.');
        }
    });
});

// Inisialisasi awal tombol notifikasi saat aplikasi dibuka
if (Notification.permission === 'granted') {
    btnRequestNotif.textContent = 'Notification Enabled ✓';
    btnRequestNotif.disabled = true;
}

// Eksekusi Event Utama Kontrol Utama
startBtn.addEventListener('click', toggleTimer);
focusBtn.addEventListener('click', () => switchMode('focus'));
breakBtn.addEventListener('click', () => switchMode('break'));

// Tampilan Awal
updateDisplay();

// Variabel global penampung durasi (dalam hitungan menit)
let customFocusMinutes = 25;
let customBreakMinutes = 5;

/**
 * Fungsi untuk mengubah durasi timer berdasarkan input kustom pengguna
 * @param {number} focusMinutes - Durasi fokus baru dalam satuan menit
 * @param {number} breakMinutes - Durasi istirahat baru dalam satuan menit
 */
function setCustomTimerDuration(focusMinutes, breakMinutes) {
    // 1. Validasi input agar memastikan angka yang dimasukkan valid dan masuk akal
    if (isNaN(focusMinutes) || focusMinutes <= 0 || isNaN(breakMinutes) || breakMinutes <= 0) {
        alert("Mohon masukkan angka durasi menit yang valid (minimal 1 menit).");
        return;
    }

    // 2. Hentikan timer terlebih dahulu jika saat ini sedang berjalan
    if (isRunning) {
        clearInterval(timerId);
        isRunning = false;
        startBtn.textContent = 'START';
    }

    // 3. Simpan konfigurasi durasi baru
    customFocusMinutes = focusMinutes;
    customBreakMinutes = breakMinutes;

    // 4. Perbarui sisa waktu (timeLeft) sesuai dengan mode aktif saat ini
    if (currentMode === 'focus') {
        timeLeft = customFocusMinutes * 60;
    } else {
        timeLeft = customBreakMinutes * 60;
    }

    // 5. Perbarui tampilan angka di layar web app dan judul tab browser
    updateDisplay();
}

document.getElementById('btn-save-timer').addEventListener('click', () => {
    const focusIn = parseInt(document.getElementById('input-focus-time').value);
    const breakIn = parseInt(document.getElementById('input-break-time').value);
    
    // Memanggil fungsi kustom durasi
    setCustomTimerDuration(focusIn, breakIn);
});

// Elemen DOM Toast
const toastAlert = document.getElementById('toast-alert');
// Letakkan ini di bagian paling atas file app.js bersama konstanta/variabel lainnya
const btnSaveTimer = document.getElementById('btn-save-timer');

/**
 * Fungsi untuk menampilkan toast alert kustom
 * @param {string} message - Pesan keberhasilan yang ingin ditampilkan
 */
function showToast(message) {
    toastAlert.textContent = message;
    toastAlert.classList.add('show');
    
    // Sembunyikan kembali otomatis setelah 2 detik
    setTimeout(() => {
        toastAlert.classList.remove('show');
    }, 2000);
}

// ===================================================
// PASANG PADA EVENT LISTENERS YANG ADA DI APP.JS KAMU:
// ===================================================

// 1. Saat tombol "Apply New Timer" diklik
btnSaveTimer.addEventListener('click', () => {
    const focusIn = parseInt(document.getElementById('input-focus-time').value);
    const breakIn = parseInt(document.getElementById('input-break-time').value);
    
    setCustomTimerDuration(focusIn, breakIn);
    
    // Pemicu Alert Sukses
    showToast('✓ Timer duration updated successfully!');
    
    setTimeout(() => {
        settingsModal.style.display = 'none'; 
    }, 500);
});

// 2. Saat ganti Tema Light
themeLightBtn.addEventListener('click', () => {
    body.className = 'theme-light';
    themeLightBtn.classList.add('active');
    themeDarkBtn.classList.remove('active');
    
    showToast('✓ Switched to Light Mode');
});

// 3. Saat ganti Tema Dark
themeDarkBtn.addEventListener('click', () => {
    body.className = 'theme-dark';
    themeDarkBtn.classList.add('active');
    themeLightBtn.classList.remove('active');
    
    showToast('✓ Switched to Dark Mode');
});

// 4. Saat pilihan Audio diubah
alarmSoundSelect.addEventListener('change', (e) => {
    selectedSound = e.target.value;
    if (selectedSound === 'custom') {
        customAudioLabel.style.display = 'inline-flex';
    } else {
        customAudioLabel.style.display = 'none';
        customAudioName.textContent = '';
        
        // Pemicu jika kembali ke audio bawaan browser
        showToast(`✓ Alarm sound changed to ${selectedSound}`);
    }
});

// 5. Saat volume selesai digeser (gunakan event 'change' agar tidak membanjiri layar saat digeser)
volumeSlider.addEventListener('change', (e) => {
    showToast(`✓ Volume set to ${e.target.value}%`);
});




