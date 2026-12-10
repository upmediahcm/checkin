import { CHIBI_PRESETS, getTodayDateStr, store } from "./store.js?v=20261209_9";
import { Office3DScene } from "./office3d.js?v=20261210_2";
import { UIController, showToast } from "./ui.js?v=20261209_9";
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
        getBuildTool: () => this.buildTool,
        onBuildClick: (gx, gz, hitInfo) => this.handleBuildClick(gx, gz, hitInfo),
        onMoveDeptTag: (deptId, x, z) => this.handleMoveDeptTag(deptId, x, z),
        onMoveAnyObject: (meta, x, z) => this.handleMoveAnyObject(meta, x, z)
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
    const savedLowPerf = localStorage.getItem("upmedia_low_perf") === "1";
    this.applyLowPerfMode(savedLowPerf, false);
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

  async tryLockMobileLandscape() {
    const isMobile =
      window.matchMedia?.("(pointer: coarse)")?.matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (!isMobile) return;
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen().catch(() => {});
      }
      if (screen.orientation?.lock) {
        await screen.orientation.lock("landscape");
      }
    } catch {
      // iOS Safari or non-fullscreen browsers may disallow programmatic orientation lock
    }
  }

  async loginSuccess(emp) {
    this.currentUser = emp;
    soundManager.playActionSuccess();
    document.getElementById("login-overlay").classList.add("hidden");
    document.getElementById("hud-root").classList.remove("hidden");
    this.tryLockMobileLandscape();
    await store.setEmployeeLoggedOut(emp.id, false);
    this.updateHud();
    this.refreshGps();
  }

  applyLowPerfMode(enabled, notify = true) {
    this.scene3d?.setLowQualityMode(enabled);
    const btn = document.getElementById("btn-toggle-low-perf");
    if (btn) {
      btn.textContent = enabled ? "⚡ Đồ họa: Nhẹ" : "⚡ Đồ họa: Cao";
      btn.classList.toggle("btn-hud-accent", enabled);
    }
    if (notify) {
      showToast(
        enabled ? "⚡ Đã bật Đồ họa Nhẹ (giảm lag cho máy cấu hình yếu)" : "✨ Đã bật Đồ họa Cao",
        "info"
      );
    }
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

    document.getElementById("btn-toggle-low-perf")?.addEventListener("click", () => {
      const next = localStorage.getItem("upmedia_low_perf") !== "1";
      localStorage.setItem("upmedia_low_perf", next ? "1" : "0");
      this.applyLowPerfMode(next, true);
      soundManager.playClick?.();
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
        if (this.buildTool !== "move") this.scene3d?.setSelectedHighlight(null);
        const assetWrap = document.getElementById("build-asset-wrap");
        if (assetWrap) assetWrap.classList.toggle("hidden", this.buildTool !== "city_asset");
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

    document.getElementById("btn-restore-base-walls")?.addEventListener("click", async () => {
      await store.commit((s) => {
        s.officeLayout = s.officeLayout || {};
        s.officeLayout.removedBaseWalls = [];
      });
      showToast("Đã khôi phục toàn bộ vách ngăn gốc ban đầu!", "success");
      soundManager.playActionSuccess();
    });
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

  async handleBuildClick(gx, gz, hitInfo = {}) {
    const deptId = document.getElementById("build-dept-select").value || "media";
    const rotY = (this.buildRotDeg * Math.PI) / 180;

    if (this.buildTool === "move") {
      // Universal drag-and-drop handles moving directly on pointerdown/pointermove/pointerup
      return;
    }

    await store.commit((s) => {
      const layout = s.officeLayout;
      layout.extraFloors = layout.extraFloors || [];
      layout.extraWalls = layout.extraWalls || [];
      layout.removedBaseWalls = layout.removedBaseWalls || [];
      layout.desks = layout.desks || [];
      layout.cityItems = layout.cityItems || [];
      layout.removedCityIds = layout.removedCityIds || [];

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
      } else if (this.buildTool === "city_asset") {
        const assetType = document.getElementById("build-asset-select")?.value || "tree_lush";
        layout.cityItems.push({
          id: `city_${Date.now()}`,
          type: assetType,
          gx,
          gz,
          rotY
        });
      } else if (this.buildTool === "rotate") {
        const targetDesk = layout.desks.find((d) => Math.abs(d.gx - gx) < 1.1 && Math.abs(d.gz - gz) < 1.1);
        if (targetDesk) {
          targetDesk.rotY = ((targetDesk.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
        } else {
          const targetWall = layout.extraWalls.find((w) => Math.abs(w.gx - gx) < 1.45 && Math.abs(w.gz - gz) < 1.45);
          if (targetWall) {
            const HALF = 0.9; // GRID_STEP / 2
            const curDir = ((Math.round(((targetWall.rotY || 0) * 180) / Math.PI / 90) % 4) + 4) % 4;
            let cx = targetWall.gx;
            let cz = targetWall.gz;
            if (curDir === 0) cz += HALF;
            else if (curDir === 1) cx -= HALF;
            else if (curDir === 2) cz -= HALF;
            else if (curDir === 3) cx += HALF;

            const nextDir = (curDir + 1) % 4;
            targetWall.rotY = nextDir * (Math.PI / 2);
            if (nextDir === 0) {
              targetWall.gx = Number(cx.toFixed(2));
              targetWall.gz = Number((cz - HALF).toFixed(2));
            } else if (nextDir === 1) {
              targetWall.gx = Number((cx + HALF).toFixed(2));
              targetWall.gz = Number(cz.toFixed(2));
            } else if (nextDir === 2) {
              targetWall.gx = Number(cx.toFixed(2));
              targetWall.gz = Number((cz + HALF).toFixed(2));
            } else {
              targetWall.gx = Number((cx - HALF).toFixed(2));
              targetWall.gz = Number(cz.toFixed(2));
            }
          } else {
            const targetCity = layout.cityItems.find((c) => Math.abs(c.gx - gx) < 2.5 && Math.abs(c.gz - gz) < 2.5);
            if (targetCity) {
              targetCity.rotY = ((targetCity.rotY || 0) + Math.PI / 2) % (Math.PI * 2);
            }
          }
        }
      } else if (this.buildTool === "erase_city") {
        if (hitInfo.customCityItemId) {
          layout.cityItems = layout.cityItems.filter((c) => c.id !== hitInfo.customCityItemId);
        } else if (hitInfo.cityItemId) {
          if (!layout.removedCityIds.includes(hitInfo.cityItemId)) {
            layout.removedCityIds.push(hitInfo.cityItemId);
          }
        } else {
          layout.cityItems = layout.cityItems.filter((c) => !(Math.abs(c.gx - gx) < 3.5 && Math.abs(c.gz - gz) < 3.5));
        }
      } else if (this.buildTool === "erase") {
        layout.extraFloors = layout.extraFloors.filter((f) => !(Math.abs(f.gx - gx) < 1.0 && Math.abs(f.gz - gz) < 1.0));
        layout.extraWalls = layout.extraWalls.filter((w) => !(Math.abs(w.gx - gx) < 1.35 && Math.abs(w.gz - gz) < 1.35));
        layout.desks = layout.desks.filter((d) => !(Math.abs(d.gx - gx) < 1.1 && Math.abs(d.gz - gz) < 1.1));
        layout.cityItems = layout.cityItems.filter((c) => !(Math.abs(c.gx - gx) < 2.6 && Math.abs(c.gz - gz) < 2.6));
        if (!layout.removedBaseWalls.some((rw) => Math.abs(rw.gx - gx) < 1.25 && Math.abs(rw.gz - gz) < 1.25)) {
          layout.removedBaseWalls.push({ gx, gz });
        }
      }
    });
    showToast("Đã cập nhật mặt bằng văn phòng 3D!", "success");
    soundManager.playActionSuccess();
  }

  async handleMoveDeptTag(deptId, x, z) {
    await store.commit((s) => {
      s.officeLayout = s.officeLayout || {};
      s.officeLayout.deptTagPositions = s.officeLayout.deptTagPositions || {};
      s.officeLayout.deptTagPositions[deptId] = { x, z };
    });
    showToast("Đã lưu vị trí mới của tag phòng ban!", "success");
    soundManager.playClick?.();
  }

  async handleMoveAnyObject(meta, x, z) {
    await store.commit((s) => {
      s.officeLayout = s.officeLayout || {};
      const layout = s.officeLayout;
      if (meta.kind === "desk") {
        const target = (layout.desks || []).find((d) => d.id === meta.id);
        if (target) {
          target.gx = x;
          target.gz = z;
        }
      } else if (meta.kind === "wall" && layout.extraWalls?.[meta.index]) {
        layout.extraWalls[meta.index].gx = x;
        layout.extraWalls[meta.index].gz = z;
      } else if (meta.kind === "floor" && layout.extraFloors?.[meta.index]) {
        layout.extraFloors[meta.index].gx = x;
        layout.extraFloors[meta.index].gz = z;
      } else if (meta.kind === "custom_city") {
        const target = (layout.cityItems || []).find((c) => c.id === meta.id);
        if (target) {
          target.gx = x;
          target.gz = z;
        }
      } else if (meta.kind === "built_city") {
        layout.movedCityPositions = layout.movedCityPositions || {};
        layout.movedCityPositions[meta.id] = { x, z };
      } else if (meta.kind === "office_prop") {
        layout.movedOfficeProps = layout.movedOfficeProps || {};
        layout.movedOfficeProps[meta.id] = { x, z };
      }
    });
    showToast("Đã di chuyển và lưu vị trí vật thể!", "success");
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
