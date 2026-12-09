import { firebaseConfig, isFirebaseConfigured } from "../firebase-config.js";

const LOCAL_STORAGE_KEY = "upmedia_chibi_office_db_v2";

export const CHIBI_PRESETS = [
  { id: 0, gender: "female", label: "Nữ • Tóc ngắn cá tính", icon: "👩🏻‍🎤", hairStyle: "short", hairColor: "#2d3436", outfitColor: "#ff6b9d", glasses: false, headphones: false },
  { id: 1, gender: "female", label: "Nữ • Tóc búi củ tỏi", icon: "👧🏻", hairStyle: "bun", hairColor: "#6c3483", outfitColor: "#a29bfe", glasses: false, headphones: false },
  { id: 2, gender: "female", label: "Nữ • Tóc dài thắt bím", icon: "👩🏻‍🌾", hairStyle: "braids", hairColor: "#5d4037", outfitColor: "#55efc4", glasses: false, headphones: false },
  { id: 3, gender: "female", label: "Nữ • Đeo kính dễ thương", icon: "👩🏻‍🏫", hairStyle: "bob", hairColor: "#3d3d3d", outfitColor: "#fdcb6e", glasses: true, headphones: false },
  { id: 4, gender: "female", label: "Nữ • Mặc vest công sở", icon: "👩🏻‍💼", hairStyle: "long", hairColor: "#1e272e", outfitColor: "#2c3e50", glasses: false, headphones: false },
  { id: 5, gender: "male", label: "Nam • Tóc vuốt dựng", icon: "🧑🏻", hairStyle: "spiky", hairColor: "#1e272e", outfitColor: "#0984e3", glasses: false, headphones: false },
  { id: 6, gender: "male", label: "Nam • Đeo tai nghe", icon: "🎧", hairStyle: "messy", hairColor: "#4a3525", outfitColor: "#6c5ce7", glasses: false, headphones: true },
  { id: 7, gender: "male", label: "Nam • Mặc hoodie", icon: "🧥", hairStyle: "hoodie", hairColor: "#2d3436", outfitColor: "#ff7675", glasses: false, headphones: false },
  { id: 8, gender: "male", label: "Nam • Đeo kính cận", icon: "🧑🏻‍💻", hairStyle: "parted", hairColor: "#2c3e50", outfitColor: "#00b894", glasses: true, headphones: false },
  { id: 9, gender: "male", label: "Nam • Mặc sơ mi", icon: "👨🏻‍💼", hairStyle: "neat", hairColor: "#111111", outfitColor: "#74b9ff", glasses: false, headphones: false }
];

export function getTodayDateStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function createInitialData() {
  const today = getTodayDateStr();
  const now = Date.now();
  const tomorrow = new Date(now + 24 * 3600 * 1000).toISOString().slice(0, 16);
  const in3Hours = new Date(now + 3 * 3600 * 1000).toISOString().slice(0, 16);

  return {
    settings: {
      companyName: "UP MEDIA",
      companyLat: 10.776889,
      companyLng: 106.700806,
      radiusMeters: 50,
      simulatedGpsMeters: null,
      simulatedTimeStr: null,
      portalUrl: "https://upmediahcm.github.io/portal/"
    },
    departments: [
      { id: "director", name: "Phòng Giám Đốc", defaultStartTime: "09:00", defaultEndTime: "16:00", color: "#feca57", zone: { x: -7, z: -5, w: 6, d: 5 } },
      { id: "media", name: "Phòng Quay Dựng / Media", defaultStartTime: "09:00", defaultEndTime: "16:00", color: "#ff9ff3", zone: { x: 1, z: -5, w: 8, d: 5 } },
      { id: "content", name: "Phòng Content / Social", defaultStartTime: "09:00", defaultEndTime: "16:00", color: "#54a0ff", zone: { x: -7, z: 2, w: 6, d: 6 } },
      { id: "account", name: "Phòng Account / Sales", defaultStartTime: "09:00", defaultEndTime: "16:00", color: "#1dd1a1", zone: { x: 1, z: 2, w: 5, d: 6 } },
      { id: "marketing", name: "Phòng Marketing", defaultStartTime: "09:00", defaultEndTime: "16:00", color: "#fd79a8", zone: { x: 7.2, z: -4.2, w: 5, d: 5 } }
    ],
    employees: [
      { id: "emp_1", code: "admin", email: "admin@upmedia.vn", password: "Bn123456@", name: "Giám Đốc UP MEDIA", role: "admin", deptId: "director", chibiType: 4, gender: "female", deskId: "desk_dir_1", customStartTime: "" },
      { id: "emp_2", code: "UP002", email: "truongphong@upmedia.vn", password: "123", name: "Minh Quân Media", role: "manager", deptId: "media", chibiType: 6, deskId: "desk_med_1", customStartTime: "" },
      { id: "emp_3", code: "UP003", email: "nhanvien@upmedia.vn", password: "123", name: "Bánh Bèo Content", role: "staff", deptId: "content", chibiType: 1, deskId: "desk_con_1", customStartTime: "" },
      { id: "emp_4", code: "UP004", email: "linh@upmedia.vn", password: "123", name: "Khánh Linh Edit", role: "staff", deptId: "media", chibiType: 0, deskId: "desk_med_2", customStartTime: "" },
      { id: "emp_5", code: "UP005", email: "huy@upmedia.vn", password: "123", name: "Gia Huy Camera", role: "staff", deptId: "media", chibiType: 7, deskId: "desk_med_3", customStartTime: "" },
      { id: "emp_6", code: "UP006", email: "trang@upmedia.vn", password: "123", name: "Thu Trang Social", role: "staff", deptId: "content", chibiType: 3, deskId: "desk_con_2", customStartTime: "" },
      { id: "emp_7", code: "UP007", email: "nam@upmedia.vn", password: "123", name: "Hoàng Nam Sales", role: "manager", deptId: "account", chibiType: 9, deskId: "desk_acc_1", customStartTime: "" },
      { id: "emp_8", code: "UP008", email: "vy@upmedia.vn", password: "123", name: "Tường Vy Account", role: "staff", deptId: "account", chibiType: 2, deskId: "desk_acc_2", customStartTime: "" }
    ],
    attendance: [
      { id: `${today}_emp_1`, empId: "emp_1", date: today, checkInTime: "08:35:10", timestamp: now - 3600000, status: "early", lateMinutes: 0, earlyMinutes: 25, distanceMeters: 12 },
      { id: `${today}_emp_4`, empId: "emp_4", date: today, checkInTime: "08:54:40", timestamp: now - 1800000, status: "ontime", lateMinutes: 0, earlyMinutes: 6, distanceMeters: 18 },
      { id: `${today}_emp_7`, empId: "emp_7", date: today, checkInTime: "09:12:05", timestamp: now - 2400000, status: "late", lateMinutes: 12, earlyMinutes: 0, distanceMeters: 25 }
    ],
    tasks: [
      {
        id: "task_1",
        title: "Dựng clip TikTok viral tuần này",
        description: "Cắt dựng 3 video ngắn hậu trường công chúa đi làm, thêm sub bắt mắt.",
        assignedTo: "emp_4",
        assignedBy: "emp_2",
        deptId: "media",
        deadline: tomorrow,
        status: "pending",
        reportNote: "",
        reportLink: "",
        createdAt: now - 7200000,
        completedAt: null
      },
      {
        id: "task_2",
        title: "Lên lịch bài Fanpage tháng 12",
        description: "Hoàn thiện content plan 15 bài cho chiến dịch cuối năm của UP MEDIA.",
        assignedTo: "emp_3",
        assignedBy: "emp_1",
        deptId: "content",
        deadline: in3Hours,
        status: "pending",
        reportNote: "",
        reportLink: "",
        createdAt: now - 5400000,
        completedAt: null
      },
      {
        id: "task_3",
        title: "Gửi báo giá gói TVC cho khách ABC",
        description: "Sử dụng template báo giá mới nhất trong Phòng Tài Nguyên.",
        assignedTo: "emp_8",
        assignedBy: "emp_7",
        deptId: "account",
        deadline: tomorrow,
        status: "done",
        reportNote: "Đã gửi mail kèm deck cho khách lúc 9h sáng.",
        reportLink: "https://drive.google.com",
        createdAt: now - 8400000,
        completedAt: now - 1200000
      }
    ],
    notices: [
      {
        id: "notice_1",
        title: "👑 Chào mừng đến với UP MEDIA 3D Office!",
        content: "Các công chúa và hoàng tử nhớ chấm công GPS trong bán kính 50m quanh cổng công ty nhé. Đi trễ là vấp té ngay cổng đó!",
        authorName: "Công Chúa Tổng Tài",
        createdAt: now - 86400000,
        pinned: true
      },
      {
        id: "notice_2",
        title: "🎬 Họp tổng kết chiến dịch Media cuối tuần",
        content: "16:00 thứ Sáu toàn bộ team Quay Dựng và Content tập trung tại sảnh chính.",
        authorName: "Công Chúa Tổng Tài",
        createdAt: now - 3600000,
        pinned: false
      }
    ],
    resources: [
      { id: "res_1", title: "Quy trình sản xuất Video UP MEDIA", category: "Quy trình", url: "https://drive.google.com", description: "SOP quay, dựng, duyệt file chuẩn công ty." },
      { id: "res_2", title: "Mẫu Báo Giá & Hợp Đồng 2026", category: "Mẫu báo giá", url: "https://docs.google.com", description: "File Google Docs dùng cho team Account / Sales." },
      { id: "res_3", title: "Kho LUTs, SFX & Font Việt Hóa", category: "Tài nguyên dựng", url: "https://drive.google.com", description: "Tài nguyên dựng phim bản quyền nội bộ." },
      { id: "res_4", title: "Template Kịch Bản TikTok / Reels", category: "Kịch bản", url: "https://notion.so", description: "Khung hook 3 giây đầu và CTA." }
    ],
    officeLayout: {
      extraFloors: [],
      extraWalls: [],
      removedBaseWalls: [],
      desks: [
        { id: "desk_dir_1", deptId: "director", gx: -7, gz: -5, rotY: 0, isExtra: false },
        { id: "desk_med_1", deptId: "media", gx: -1, gz: -5, rotY: 0, isExtra: false },
        { id: "desk_med_2", deptId: "media", gx: 2, gz: -5, rotY: 0, isExtra: false },
        { id: "desk_med_3", deptId: "media", gx: 5, gz: -5, rotY: 0, isExtra: false },
        { id: "desk_con_1", deptId: "content", gx: -8, gz: 1, rotY: Math.PI / 2, isExtra: false },
        { id: "desk_con_2", deptId: "content", gx: -8, gz: 4, rotY: Math.PI / 2, isExtra: false },
        { id: "desk_con_3", deptId: "content", gx: -5, gz: 1, rotY: -Math.PI / 2, isExtra: false },
        { id: "desk_acc_1", deptId: "account", gx: 0, gz: 1, rotY: 0, isExtra: false },
        { id: "desk_acc_2", deptId: "account", gx: 3, gz: 1, rotY: 0, isExtra: false },
        { id: "desk_acc_3", deptId: "account", gx: 0, gz: 4, rotY: 0, isExtra: false }
      ]
    }
  };
}

class OfficeStore {
  constructor() {
    this.state = null;
    this.listeners = new Set();
    this.mode = "local"; // "firebase" | "local"
    this.firestore = null;
    this.docRef = null;
    this.unsubFirestore = null;
    this.channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("upmedia_sync") : null;
  }

  async init() {
    if (isFirebaseConfigured()) {
      try {
        const [{ initializeApp }, fs] = await Promise.all([
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
        ]);
        const app = initializeApp(firebaseConfig);
        const db = fs.getFirestore(app);
        this.firestore = fs;
        this.docRef = fs.doc(db, "upmedia_office", "main_state");

        const snap = await fs.getDoc(this.docRef);
        if (!snap.exists()) {
          const seed = createInitialData();
          await fs.setDoc(this.docRef, seed);
          this.state = seed;
        } else {
          this.state = snap.data();
          const legacyAdmin = (this.state.employees || []).find((e) => e.id === "emp_1" && e.code === "UP001" && e.password === "123");
          if (legacyAdmin) {
            legacyAdmin.code = "admin";
            legacyAdmin.email = "admin@upmedia.vn";
            legacyAdmin.password = "Bn123456@";
          }
          if (!this.state.settings?.portalUrl || this.state.settings.portalUrl === "https://example.com") {
            this.state.settings = this.state.settings || {};
            this.state.settings.portalUrl = "https://upmediahcm.github.io/portal/";
          }
          if (legacyAdmin || this.state.settings?.portalUrl === "https://upmediahcm.github.io/portal/") {
            await fs.setDoc(this.docRef, this.state);
          }
        }

        this.unsubFirestore = fs.onSnapshot(this.docRef, (docSnap) => {
          if (docSnap.exists()) {
            this.state = docSnap.data();
            this.notify();
          }
        });
        this.mode = "firebase";
        return;
      } catch (err) {
        console.warn("Firebase init failed, falling back to LocalStorage:", err);
      }
    }

    // LocalStorage Fallback
    this.mode = "local";
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        this.state = JSON.parse(saved);
        const legacyAdmin = (this.state.employees || []).find((e) => e.id === "emp_1" && e.code === "UP001" && e.password === "123");
        if (legacyAdmin) {
          legacyAdmin.code = "admin";
          legacyAdmin.email = "admin@upmedia.vn";
          legacyAdmin.password = "Bn123456@";
        }
        if (!this.state.settings?.portalUrl || this.state.settings.portalUrl === "https://example.com") {
          this.state.settings = this.state.settings || {};
          this.state.settings.portalUrl = "https://upmediahcm.github.io/portal/";
        }
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
      } catch {
        this.state = createInitialData();
      }
    } else {
      this.state = createInitialData();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
    }

    window.addEventListener("storage", (e) => {
      if (e.key === LOCAL_STORAGE_KEY && e.newValue) {
        this.state = JSON.parse(e.newValue);
        this.notify();
      }
    });

    if (this.channel) {
      this.channel.onmessage = (e) => {
        if (e.data && e.data.type === "STATE_UPDATED") {
          this.state = e.data.state;
          this.notify();
        }
      };
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    if (this.state) fn(this.state);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) {
      fn(this.state);
    }
  }

  async commit(mutator) {
    const next = structuredClone(this.state);
    mutator(next);
    this.state = next;
    this.notify();

    if (this.mode === "firebase" && this.docRef && this.firestore) {
      try {
        await this.firestore.setDoc(this.docRef, next);
      } catch (err) {
        console.error("Firestore save error:", err);
      }
    } else {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      this.channel?.postMessage({ type: "STATE_UPDATED", state: next });
    }
  }

  getCurrentNow() {
    const now = new Date();
    const sim = this.state?.settings?.simulatedTimeStr;
    if (sim && /^\d{2}:\d{2}$/.test(sim)) {
      const [h, m] = sim.split(":").map(Number);
      now.setHours(h, m, 0, 0);
    }
    return now;
  }

  getEmployeeStartTime(emp) {
    if (emp.customStartTime && /^\d{2}:\d{2}$/.test(emp.customStartTime)) {
      return emp.customStartTime;
    }
    const dept = this.state.departments.find((d) => d.id === emp.deptId);
    return dept?.defaultStartTime || "09:00";
  }

  getEmployeeEndTime(emp) {
    if (emp.customEndTime && /^\d{2}:\d{2}$/.test(emp.customEndTime)) {
      return emp.customEndTime;
    }
    const dept = this.state.departments.find((d) => d.id === emp.deptId);
    return dept?.defaultEndTime || "16:00";
  }

  getTodayAttendance(empId) {
    const today = getTodayDateStr();
    return this.state.attendance.find((a) => a.empId === empId && a.date === today) || null;
  }

  /**
   * Determines employee real-time status:
   * - Stays online even if logged out or browser closed, until checked out at scheduled endTime!
   */
  getEmployeeStatus(emp, nowDate = this.getCurrentNow()) {
    if (emp.isLoggedOut === true) {
      return "offline";
    }

    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    const endStr = this.getEmployeeEndTime(emp);
    const [eh, em] = endStr.split(":").map(Number);
    const endMins = eh * 60 + em;

    if (nowMins >= endMins) {
      return "checked_out";
    }

    const att = this.getTodayAttendance(emp.id);
    if (att) {
      if (att.checkedOut) return "checked_out";
      return att.status;
    }

    const startStr = this.getEmployeeStartTime(emp);
    const [sh, sm] = startStr.split(":").map(Number);
    const startMins = sh * 60 + sm;

    if (nowMins > startMins + 60) {
      return "absent";
    }
    return "commuting";
  }

  setEmployeeLoggedOut(empId, isLoggedOut) {
    const activities = ["coffee", "vincom", "cinema"];
    const picked = activities[Math.floor(Math.random() * activities.length)];
    return this.commit((s) => {
      const emp = s.employees.find((e) => e.id === empId);
      if (emp) {
        emp.isLoggedOut = isLoggedOut;
        if (isLoggedOut) {
          emp.logoutActivity = picked;
        }
      }
    });
  }

  autoCheckOutBySchedule(nowDate = this.getCurrentNow()) {
    const today = getTodayDateStr();
    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    const toCheckOut = [];
    for (const emp of this.state?.employees || []) {
      const att = this.state.attendance.find((a) => a.empId === emp.id && a.date === today && !a.checkedOut);
      if (!att) continue;
      const endStr = this.getEmployeeEndTime(emp);
      const [eh, em] = endStr.split(":").map(Number);
      if (nowMins >= eh * 60 + em) {
        toCheckOut.push({ attId: att.id, endStr });
      }
    }
    if (toCheckOut.length === 0) return Promise.resolve();
    const map = new Map(toCheckOut.map((x) => [x.attId, x.endStr]));
    return this.commit((s) => {
      s.attendance.forEach((a) => {
        if (map.has(a.id) && !a.checkedOut) {
          a.checkedOut = true;
          a.checkOutTime = `${map.get(a.id)}:00`;
        }
      });
    });
  }

  async changePassword(empId, oldPw, newPw) {
    const emp = (this.state?.employees || []).find((e) => e.id === empId);
    if (!emp) return { ok: false, error: "Không tìm thấy tài khoản!" };
    if (emp.password !== oldPw) return { ok: false, error: "Mật khẩu hiện tại không đúng!" };
    if (!newPw || newPw.length < 3) return { ok: false, error: "Mật khẩu mới phải từ 3 ký tự trở lên!" };
    await this.commit((s) => {
      const target = s.employees.find((e) => e.id === empId);
      if (target) target.password = newPw;
    });
    return { ok: true };
  }

  authenticate(identifier, password) {
    const idClean = identifier.trim().toLowerCase();
    return this.state.employees.find(
      (e) =>
        (e.code.toLowerCase() === idClean || e.email.toLowerCase() === idClean) &&
        e.password === password
    ) || null;
  }

  resetDemoData() {
    const fresh = createInitialData();
    return this.commit((s) => {
      Object.assign(s, fresh);
    });
  }
}

export const store = new OfficeStore();
