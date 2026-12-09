import { CHIBI_PRESETS, getTodayDateStr, store } from "./store.js?v=20261209_8";
import { Office3DScene } from "./office3d.js?v=20261209_8";
import { UIController, showToast } from "./ui.js?v=20261209_8";
import { getBrowserLocation, haversineDistanceMeters, watchBrowserLocation } from "./gps.js";
import { soundManager } from "./soundManager.js";

class App {
  constructor() {
    this.currentUser = null;
    this.currentGpsDistance = null;
    this.lastRealCoords = null;
    this.buildTool = "floor";
    this.buildRotDeg = 0;
    this.movingDeskId = null;
    this.scene3d = null;
    this.ui = null;
    this.hudAutoHideTimer = null;
  }

  async start() {
    await store.init();

    const modeBadge = document.getElementById("storage-mode-badge");
    modeBadge.textContent =
      store.mode === "firebase"
        ? "🔥 Đang kết nối Firebase Firestore Realtime"
        : "💾 Đang chạy chế độ LocalStorage (Điền firebase-config.js để bật Realtime Cloud)";

    this.scene3d = new Office3DScene(
      document.getElementById("canvas-container"),
      document.getElementById("labels-container"),
      document.getElementById("scene-tooltip"),
      {
        onInteract: (type) => {
          if (this.currentUser) this.ui.openModal(type);
        },
        onChibiClick: (empId, clientX, clientY) => {
          if (this.currentUser) this.openChibiActionMenu(empId, clientX, clientY);
        },
        onBuildClick: (gx, gz) => this.handleBuildClick(gx, gz)
      }
    );

    this.ui = new UIController(this);

    store.subscribe((state) => {
      this.scene3d.syncWithState(state);
      if (this.currentUser) {
        const refreshed = state.employees.find((e) => e.id === this.currentUser.id);
        if (refreshed) this.currentUser = refreshed;
        this.updateHud();
        this.ui.renderActiveModal();
      }
    });

    this.bindLoginEvents();
    this.bindHudEvents();
    soundManager.initGlobalAudio();
    this.startClock();
    this.startGpsWatcher();
  }

  bindLoginEvents() {
    const form = document.getElementById("login-form");
    const errEl = document.getElementById("login-error");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("login-identifier").value;
      const pw = document.getElementById("login-password").value;
      const emp = store.authenticate(id, pw);
      if (!emp) {
        soundManager.playError();
        errEl.textContent = "Sai tài khoản / email hoặc mật khẩu!";
        errEl.classList.remove("hidden");
        return;
      }
      errEl.classList.add("hidden");
      this.loginSuccess(emp);
    });
  }

  async loginSuccess(emp) {
    this.currentUser = emp;
    soundManager.playActionSuccess();
    document.getElementById("login-overlay").classList.add("hidden");
    document.getElementById("hud-root").classList.remove("hidden");
    await store.setEmployeeLoggedOut(emp.id, false);
    this.updateHud();
    this.refreshGps();
  }

  async logout() {
    const loggedOutId = this.currentUser?.id;
    this.currentUser = null;
    sessionStorage.removeItem("upmedia_logged_emp");
    this.scene3d.setBuildMode(false);
    document.getElementById("build-mode-bar").classList.add("hidden");
    document.getElementById("hud-root").classList.add("hidden");
    document.getElementById("login-overlay").classList.remove("hidden");
    this.ui.closeModal();
    if (loggedOutId) {
      await store.setEmployeeLoggedOut(loggedOutId, true);
    }
  }

  bindHudEvents() {
    const hudRoot = document.getElementById("hud-root");
    const toggleBtn = document.getElementById("btn-hud-toggle");
    const arrowIcon = toggleBtn?.querySelector(".arrow-icon");

    const setHudCollapsed = (collapsed) => {
      if (!hudRoot) return;
      hudRoot.classList.toggle("hud-collapsed", collapsed);
      if (arrowIcon) arrowIcon.textContent = collapsed ? "▼" : "▲";
      clearTimeout(this.hudAutoHideTimer);
      if (!collapsed) {
        this.hudAutoHideTimer = setTimeout(() => {
          setHudCollapsed(true);
        }, 10000);
      }
    };

    const resetAutoHide = () => {
      if (!hudRoot || hudRoot.classList.contains("hud-collapsed")) return;
      clearTimeout(this.hudAutoHideTimer);
      this.hudAutoHideTimer = setTimeout(() => {
        setHudCollapsed(true);
      }, 10000);
    };

    toggleBtn?.addEventListener("click", () => {
      const isCollapsed = hudRoot.classList.contains("hud-collapsed");
      setHudCollapsed(!isCollapsed);
    });

    document.querySelectorAll(".hud-top-left, .hud-top-right, .hud-bottom-left").forEach((panel) => {
      ["pointerdown", "click", "keydown", "input"].forEach((evt) => {
        panel.addEventListener(evt, resetAutoHide, { passive: true });
      });
    });

    document.getElementById("btn-logout").addEventListener("click", () => this.logout());

    this.bindChibiActionMenu();

    document.querySelectorAll("[data-open-modal]").forEach((btn) => {
      btn.addEventListener("click", () => this.ui.openModal(btn.dataset.openModal));
    });

    document.getElementById("btn-checkin").addEventListener("click", () => this.handleCheckIn());

    document.querySelectorAll(".btn-time-sim").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const val = btn.dataset.simTime === "real" ? null : btn.dataset.simTime;
        await store.commit((s) => {
          s.settings.simulatedTimeStr = val;
        });
        showToast(val ? `Đang giả lập đồng hồ: ${val}` : "Đã chuyển về giờ hệ thống thật", "success");
        this.updateClockDisplay();
      });
    });

    document.getElementById("btn-toggle-bgm")?.addEventListener("click", (e) => {
      const on = soundManager.toggleBgm();
      e.currentTarget.textContent = on ? "🎵 Nhạc: Bật" : "🔇 Nhạc: Tắt";
    });

    document.getElementById("btn-toggle-sfx")?.addEventListener("click", (e) => {
      const on = soundManager.toggleSfx();
      e.currentTarget.textContent = on ? "🔊 SFX: Bật" : "🔕 SFX: Tắt";
    });

    // Build mode controls
    const buildBar = document.getElementById("build-mode-bar");
    document.getElementById("btn-build-mode").addEventListener("click", () => {
      const next = !this.scene3d.buildMode;
      this.scene3d.setBuildMode(next);
      buildBar.classList.toggle("hidden", !next);
      this.populateBuildDeptSelect();
    });

    document.getElementById("btn-exit-build").addEventListener("click", () => {
      this.movingDeskId = null;
      this.scene3d.setBuildMode(false);
      buildBar.classList.add("hidden");
    });

    document.querySelectorAll(".build-tool").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.movingDeskId = null;
        document.querySelectorAll(".build-tool").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
        this.buildTool = btn.dataset.buildTool;
      });
    });

    const rotLabels = {
      0: "0° (Nhìn lên)",
      90: "90° (Nhìn trái)",
      180: "180° (Nhìn xuống)",
      270: "270° (Nhìn phải)"
    };
    const cycleBuildRotation = () => {
      this.buildRotDeg = (this.buildRotDeg + 90) % 360;
      const lbl = document.getElementById("build-rot-label");
      if (lbl) lbl.textContent = rotLabels[this.buildRotDeg];
      this.scene3d?.setBuildRotation((this.buildRotDeg * Math.PI) / 180);
    };

    document.getElementById("btn-build-rotate")?.addEventListener("click", cycleBuildRotation);
    document.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() === "r" && this.scene3d?.buildMode && document.activeElement?.tagName !== "INPUT") {
        cycleBuildRotation();
      }
    });

    document.getElementById("btn-add-dept-quick").addEventListener("click", async () => {
      const name = prompt("Nhập tên phòng ban mới:");
      if (!name || !name.trim()) return;
      await store.commit((s) => {
        s.departments.push({
          id: `dept_${Date.now()}`,
          name: name.trim(),
          defaultStartTime: "09:00",
          color: "#a29bfe"
        });
      });
      this.populateBuildDeptSelect();
      showToast(`Đã thêm phòng ban: ${name.trim()}`, "success");
    });
  }

  populateBuildDeptSelect() {
    const sel = document.getElementById("build-dept-select");
    sel.innerHTML = store.state.departments
      .map((d) => `<option value="${d.id}">${d.name}</option>`)
      .join("");
  }

  async handleBuildClick(gx, gz) {
    const deptId = document.getElementById("build-dept-select").value || "media";
    const rotY = (this.buildRotDeg * Math.PI) / 180;

    if (this.buildTool === "move") {
      const desks = store.state.officeLayout?.desks || [];
      if (!this.movingDeskId) {
        const picked = desks.find((d) => Math.abs(d.gx - gx) < 1.1 && Math.abs(d.gz - gz) < 1.1);
        if (!picked) {
          soundManager.playError();
          showToast("Hãy click vào một bàn làm việc để chọn di chuyển!", "warn");
          return;
        }
        this.movingDeskId = picked.id;
        soundManager.playClick();
        showToast(`Đã chọn bàn ${picked.id}! Click vào ô lưới mới để đặt bàn.`, "info");
        return;
      } else {
        const movingId = this.movingDeskId;
        this.movingDeskId = null;
        await store.commit((s) => {
          const target = (s.officeLayout?.desks || []).find((d) => d.id === movingId);
          if (target) {
            target.gx = gx;
            target.gz = gz;
          }
        });
        showToast("Đã di chuyển bàn làm việc tới vị trí mới!", "success");
        soundManager.playActionSuccess();
        return;
      }
    }

    await store.commit((s) => {
      const layout = s.officeLayout;
      layout.extraFloors = layout.extraFloors || [];
      layout.extraWalls = layout.extraWalls || [];
      layout.removedBaseWalls = layout.removedBaseWalls || [];
      layout.desks = layout.desks || [];

      if (this.buildTool === "floor") {
        const exists = layout.extraFloors.some((f) => Math.abs(f.gx - gx) < 0.5 && Math.abs(f.gz - gz) < 0.5);
        if (!exists) layout.extraFloors.push({ gx, gz });
      } else if (this.buildTool === "wall") {
        layout.extraWalls.push({ gx, gz, deptId, rotY });
      } else if (this.buildTool === "desk") {
        layout.desks.push({
          id: `desk_${Date.now()}`,
          deptId,
          gx,
          gz,
          rotY,
          isExtra: true
        });
      } else if (this.buildTool === "rotate") {
        const targetDesk = layout.desks.find((d) => Math.abs(d.gx - gx) < 1.1 && Math.abs(d.gz - gz) < 1.1);
        if (targetDesk) {
          targetDesk.rotY = ((targetDesk.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
        } else {
          const targetWall = layout.extraWalls.find((w) => Math.abs(w.gx - gx) < 1.1 && Math.abs(w.gz - gz) < 1.1);
          if (targetWall) {
            targetWall.rotY = ((targetWall.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
          }
        }
      } else if (this.buildTool === "erase") {
        layout.extraFloors = layout.extraFloors.filter((f) => !(Math.abs(f.gx - gx) < 1.0 && Math.abs(f.gz - gz) < 1.0));
        layout.extraWalls = layout.extraWalls.filter((w) => !(Math.abs(w.gx - gx) < 1.0 && Math.abs(w.gz - gz) < 1.0));
        layout.desks = layout.desks.filter((d) => !(Math.abs(d.gx - gx) < 1.1 && Math.abs(d.gz - gz) < 1.1));
        if (!layout.removedBaseWalls.some((rw) => Math.abs(rw.gx - gx) < 0.8 && Math.abs(rw.gz - gz) < 0.8)) {
          layout.removedBaseWalls.push({ gx, gz });
        }
      }
    });
    showToast("Đã cập nhật mặt bằng văn phòng 3D!", "success");
    soundManager.playActionSuccess();
  }

  updateHud() {
    const u = this.currentUser;
    if (!u) return;
    const preset = CHIBI_PRESETS[u.chibiType % CHIBI_PRESETS.length];
    const dept = store.state.departments.find((d) => d.id === u.deptId);
    const startTime = store.getEmployeeStartTime(u);

    document.getElementById("hud-user-avatar").textContent = preset.icon;
    document.getElementById("hud-user-name").textContent = u.name;
    document.getElementById("hud-user-role").textContent =
      u.role === "admin" ? "Giám đốc" : u.role === "manager" ? "Trưởng phòng" : "Nhân viên";
    document.getElementById("hud-user-dept").textContent = `${dept?.name || "UP MEDIA"} • Giờ chuẩn: ${startTime}`;

    document.getElementById("btn-manager-panel").classList.toggle("hidden", u.role !== "manager" && u.role !== "admin");
    document.getElementById("btn-admin-panel").classList.toggle("hidden", u.role !== "admin");
    document.getElementById("btn-build-mode").classList.toggle("hidden", u.role !== "admin");
    document.getElementById("admin-sim-row")?.classList.toggle("hidden", u.role !== "admin");

    const pendingCount = store.state.tasks.filter((t) => t.assignedTo === u.id && t.status === "pending").length;
    const badge = document.getElementById("badge-pending-tasks");
    badge.textContent = pendingCount;
    badge.classList.toggle("hidden", pendingCount === 0);

    this.updateCheckInButton();
  }

  updateClockDisplay() {
    const now = store.getCurrentNow();
    const sim = store.state?.settings?.simulatedTimeStr;
    document.getElementById("hud-clock-time").textContent = sim
      ? `${sim}:00 (Test)`
      : now.toLocaleTimeString("vi-VN", { hour12: false });
    document.getElementById("hud-clock-date").textContent = now.toLocaleDateString("vi-VN", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit"
    });
    document.querySelectorAll(".btn-time-sim").forEach((btn) => {
      const target = btn.dataset.simTime === "real" ? null : btn.dataset.simTime;
      btn.classList.toggle("btn-hud-admin", target === (sim || null));
    });
    store.autoCheckOutBySchedule(now);
  }

  startClock() {
    this.updateClockDisplay();
    setInterval(() => this.updateClockDisplay(), 1000);
  }

  startGpsWatcher() {
    watchBrowserLocation(
      (coords) => {
        this.lastRealCoords = coords;
        this.refreshGps();
      },
      () => {
        this.refreshGps();
      }
    );
    this.refreshGps();
  }

  async refreshGps() {
    const settings = store.state.settings;
    const pill = document.getElementById("hud-gps-pill");
    const text = document.getElementById("hud-gps-text");

    if (settings.simulatedGpsMeters !== null && settings.simulatedGpsMeters !== undefined) {
      this.currentGpsDistance = settings.simulatedGpsMeters;
    } else {
      if (!this.lastRealCoords) {
        try {
          this.lastRealCoords = await getBrowserLocation();
        } catch {
          this.lastRealCoords = null;
        }
      }
      if (this.lastRealCoords) {
        this.currentGpsDistance = haversineDistanceMeters(
          this.lastRealCoords.lat,
          this.lastRealCoords.lng,
          settings.companyLat,
          settings.companyLng
        );
      } else {
        this.currentGpsDistance = null;
      }
    }

    const radius = settings.radiusMeters || 50;
    if (this.currentGpsDistance === null) {
      pill.className = "gps-pill gps-far";
      text.textContent = "Chưa có GPS (Admin có thể bật Giả lập GPS)";
    } else if (this.currentGpsDistance <= radius) {
      pill.className = "gps-pill gps-ok";
      text.textContent = `Bạn đang cách UP MEDIA ${this.currentGpsDistance}m - Hợp lệ`;
    } else {
      pill.className = "gps-pill gps-far";
      text.textContent = `Bạn đang cách UP MEDIA ${this.currentGpsDistance}m (> ${radius}m)`;
    }

    this.updateCheckInButton();
  }

  updateCheckInButton() {
    if (!this.currentUser) return;
    const btn = document.getElementById("btn-checkin");
    const todayAtt = store.getTodayAttendance(this.currentUser.id);
    const radius = store.state.settings.radiusMeters || 50;

    if (todayAtt) {
      btn.disabled = true;
      btn.classList.add("checked-in");
      btn.textContent =
        todayAtt.status === "early"
          ? "🌟 Gương mẫu đi sớm ☕"
          : todayAtt.status === "late"
          ? `🐢 Đã chấm công (Trễ ${todayAtt.lateMinutes}p)`
          : "✅ Đã chấm công";
      return;
    }

    btn.classList.remove("checked-in");
    btn.textContent = "📍 Chấm Công";
    btn.disabled = this.currentGpsDistance === null || this.currentGpsDistance > radius;
  }

  async handleCheckIn() {
    if (!this.currentUser) return;
    const radius = store.state.settings.radiusMeters || 50;
    if (this.currentGpsDistance === null || this.currentGpsDistance > radius) {
      soundManager.playError();
      showToast(`Bạn cần ở trong bán kính <= ${radius}m quanh UP MEDIA để chấm công!`, "warn");
      return;
    }

    const now = store.getCurrentNow();
    const startStr = store.getEmployeeStartTime(this.currentUser);
    const [sh, sm] = startStr.split(":").map(Number);
    const startMins = sh * 60 + sm;
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const lateMinutes = Math.max(0, nowMins - startMins);
    const earlyMinutes = Math.max(0, startMins - nowMins);
    const status = lateMinutes > 0 ? "late" : earlyMinutes >= 15 ? "early" : "ontime";
    const today = getTodayDateStr();
    const timeStr = store.state.settings.simulatedTimeStr
      ? `${store.state.settings.simulatedTimeStr}:00`
      : now.toLocaleTimeString("vi-VN", { hour12: false });

    await store.commit((s) => {
      s.attendance.push({
        id: `${today}_${this.currentUser.id}`,
        empId: this.currentUser.id,
        date: today,
        checkInTime: timeStr,
        timestamp: Date.now(),
        status,
        lateMinutes,
        earlyMinutes,
        distanceMeters: this.currentGpsDistance
      });
    });

    this.scene3d.triggerCheckInAnimation(this.currentUser.id, status);
    soundManager.playCheckIn(status);

    if (status === "early") {
      showToast(`🌟 Gương mẫu đi sớm ${earlyMinutes} phút! Ghé làm ly cà phê sữa đá rồi vào bàn nhé ☕`, "success");
    } else if (status === "late") {
      showToast(`Ôi không! Bạn đi trễ ${lateMinutes} phút — Công chúa vấp té ngay cổng rồi! 💫`, "warn");
    } else {
      showToast("Chấm công đúng giờ! Công chúa tung tăng vào bàn làm việc! ✨", "success");
    }
  }

  bindChibiActionMenu() {
    const menu = document.getElementById("chibi-action-menu");
    const closeBtn = document.getElementById("chibi-action-close");
    if (!menu) return;

    closeBtn?.addEventListener("click", () => this.closeChibiActionMenu());

    menu.querySelectorAll("[data-social-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.socialAction;
        const targetId = menu.dataset.targetEmpId;
        this.closeChibiActionMenu();
        if (!targetId) return;

        // If user clicked someone else, currentUser performs the action on them.
        // If user clicked themselves, pick another colleague to perform the action on them!
        const allIds = store.state.employees.map((e) => e.id).filter((id) => id !== targetId);
        let initiatorId = this.currentUser?.id;
        if (!initiatorId || initiatorId === targetId) {
          initiatorId = allIds[Math.floor(Math.random() * allIds.length)] || targetId;
        }
        this.scene3d.triggerSocialAction(initiatorId, targetId, action);
        soundManager.playClick?.();
      });
    });

    document.addEventListener("pointerdown", (e) => {
      if (!menu.classList.contains("hidden") && !menu.contains(e.target)) {
        // Delay slightly so canvas click handler can open/replace cleanly
        setTimeout(() => {
          if (!menu.dataset.justOpened) this.closeChibiActionMenu();
        }, 0);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeChibiActionMenu();
    });
  }

  openChibiActionMenu(empId, clientX, clientY) {
    const menu = document.getElementById("chibi-action-menu");
    const titleEl = document.getElementById("chibi-action-target");
    if (!menu) return;
    const emp = store.state.employees.find((e) => e.id === empId);
    menu.dataset.targetEmpId = empId;
    menu.dataset.justOpened = "1";
    setTimeout(() => delete menu.dataset.justOpened, 80);

    if (titleEl) {
      titleEl.textContent = `🎯 ${emp ? emp.name : "Nhân vật"}`;
    }
    menu.classList.remove("hidden");
    const w = 220;
    const h = 235;
    const left = Math.min(Math.max(12, clientX + 10), window.innerWidth - w - 12);
    const top = Math.min(Math.max(12, clientY + 10), window.innerHeight - h - 12);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  closeChibiActionMenu() {
    document.getElementById("chibi-action-menu")?.classList.add("hidden");
  }
}

const app = new App();
app.start();
