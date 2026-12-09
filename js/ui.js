import { CHIBI_PRESETS, getTodayDateStr, store } from "./store.js?v=20261209_7";
import { getBrowserLocation } from "./gps.js";
import { soundManager } from "./soundManager.js";

export function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatDeadlineCountdown(isoStr) {
  if (!isoStr) return "Không có hạn";
  const diff = new Date(isoStr).getTime() - Date.now();
  if (diff <= 0) return "⏰ Đã quá hạn!";
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `⏳ Còn ${days} ngày ${hours % 24} giờ`;
  if (hours > 0) return `⏳ Còn ${hours} giờ ${mins % 60} phút`;
  return `🔥 Còn ${mins} phút`;
}

export class UIController {
  constructor(app) {
    this.app = app;
    this.activeModal = null;
    this.adminTab = "staff";
    this.managerTab = "team";
    this.tasksTab = "mine";
    this.tasksFilterEmpId = "all";

    this.backdrop = document.getElementById("modal-backdrop");
    this.modalTitle = document.getElementById("modal-title");
    this.modalBody = document.getElementById("modal-body");

    document.getElementById("modal-close").addEventListener("click", () => this.closeModal());
    this.backdrop.addEventListener("click", (e) => {
      if (e.target === this.backdrop) this.closeModal();
    });
  }

  openModal(type) {
    this.activeModal = type;
    this.backdrop.classList.remove("hidden");
    soundManager.playOpenModal();
    this.renderActiveModal();
  }

  closeModal() {
    if (this.activeModal) soundManager.playCloseModal();
    this.activeModal = null;
    this.backdrop.classList.add("hidden");
  }

  renderActiveModal() {
    if (!this.activeModal || !this.app.currentUser) return;
    switch (this.activeModal) {
      case "notices":
        this.renderNoticesModal();
        break;
      case "attendance":
        this.renderAttendanceModal();
        break;
      case "resources":
        this.renderResourcesModal();
        break;
      case "tasks":
        this.renderMyTasksModal();
        break;
      case "manager":
        this.renderManagerModal();
        break;
      case "admin":
        this.renderAdminModal();
        break;
      case "change_password":
        this.renderChangePasswordModal();
        break;
    }
  }

  buildTimeSelectOptions(selectedVal = "", includeInherit = false, inheritLabel = "Theo phòng ban") {
    const slots = [];
    if (includeInherit) {
      slots.push(`<option value="" ${!selectedVal ? "selected" : ""}>${inheritLabel}</option>`);
    }
    for (let h = 6; h <= 23; h++) {
      for (const m of [0, 30]) {
        const val = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
        slots.push(`<option value="${val}" ${selectedVal === val ? "selected" : ""}>${val}</option>`);
      }
    }
    return slots.join("");
  }

  renderChangePasswordModal() {
    this.modalTitle.textContent = "🔑 Đổi Mật Khẩu Tài Khoản";
    const u = this.app.currentUser;
    this.modalBody.innerHTML = `
      <form id="change-pw-form" class="card-box">
        <p style="margin-top:0;font-size:13px;color:var(--ink-muted);">Tài khoản: <strong>${escapeHtml(u?.name || "")}</strong> (${escapeHtml(u?.code || "")})</p>
        <div class="form-group">
          <label>Mật khẩu hiện tại</label>
          <input name="oldPw" type="password" placeholder="Nhập mật khẩu hiện tại" required />
        </div>
        <div class="form-group">
          <label>Mật khẩu mới</label>
          <input name="newPw" type="password" placeholder="Nhập mật khẩu mới (tối thiểu 3 ký tự)" required />
        </div>
        <div class="form-group">
          <label>Xác nhận mật khẩu mới</label>
          <input name="confirmPw" type="password" placeholder="Nhập lại mật khẩu mới" required />
        </div>
        <button type="submit" class="btn btn-primary">💾 Cập nhật mật khẩu</button>
      </form>
    `;

    const form = document.getElementById("change-pw-form");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.newPw.value !== form.confirmPw.value) {
        soundManager.playError();
        showToast("Mật khẩu xác nhận không khớp!", "warn");
        return;
      }
      const res = await store.changePassword(u.id, form.oldPw.value, form.newPw.value);
      if (!res.ok) {
        soundManager.playError();
        showToast(res.error || "Không thể đổi mật khẩu!", "warn");
        return;
      }
      soundManager.playActionSuccess();
      showToast("Đã đổi mật khẩu thành công!", "success");
      this.closeModal();
    });
  }

  renderNoticesModal(editingNoticeId = null) {
    this.modalTitle.textContent = "📢 Bảng Thông Cáo Chung — UP MEDIA";
    const isAdmin = this.app.currentUser?.role === "admin";
    const notices = [...store.state.notices].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);

    const adminAddHtml = isAdmin
      ? `
      <form id="notices-add-form" class="card-box" style="border:1.5px solid #ffd43b;background:#fffdf2;">
        <h3>➕ Giám Đốc: Đăng Thông Cáo Mới</h3>
        <div class="form-group"><label>Tiêu đề</label><input name="title" placeholder="VD: Thông báo lịch họp..." required /></div>
        <div class="form-group"><label>Nội dung</label><textarea name="content" rows="2" placeholder="Nhập nội dung thông báo..." required></textarea></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <label style="font-size:12px;display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="pinned" /> 📌 Ghim lên đầu</label>
          <button type="submit" class="btn btn-primary btn-sm">📢 Đăng thông cáo</button>
        </div>
      </form>`
      : "";

    const listHtml =
      notices.length === 0
        ? `<div class="card-box"><p>Chưa có thông báo nào.</p></div>`
        : notices
            .map((n) => {
              if (isAdmin && editingNoticeId === n.id) {
                return `
                  <form class="card-box notice-edit-form" data-notice-id="${n.id}" style="border:2px solid var(--primary);">
                    <h3>✏️ Sửa Thông Cáo</h3>
                    <div class="form-group"><label>Tiêu đề</label><input name="title" value="${escapeHtml(n.title)}" required /></div>
                    <div class="form-group"><label>Nội dung</label><textarea name="content" rows="3" required>${escapeHtml(n.content)}</textarea></div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <label style="font-size:12px;display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="pinned" ${n.pinned ? "checked" : ""} /> 📌 Ghim lên đầu</label>
                      <div style="display:flex;gap:6px;">
                        <button type="submit" class="btn btn-sm btn-success">💾 Lưu</button>
                        <button type="button" class="btn btn-sm btn-secondary notice-cancel-edit">Hủy</button>
                      </div>
                    </div>
                  </form>`;
              }
              return `
                <div class="card-box">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:15px;">${n.pinned ? "📌 " : ""}${escapeHtml(n.title)}</strong>
                    <span class="pill pill-pink">${new Date(n.createdAt).toLocaleDateString("vi-VN")}</span>
                  </div>
                  <p style="font-size:13px;line-height:1.5;margin-bottom:8px;">${escapeHtml(n.content)}</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <small style="color:#636e72;font-weight:700;">Đăng bởi: ${escapeHtml(n.authorName)}</small>
                    ${
                      isAdmin
                        ? `<div style="display:flex;gap:6px;">
                             <button type="button" class="btn btn-sm btn-secondary notice-btn-edit" data-notice-id="${n.id}">✏️ Sửa</button>
                             <button type="button" class="btn btn-sm btn-danger notice-btn-del" data-notice-id="${n.id}">🗑️ Xóa</button>
                           </div>`
                        : ""
                    }
                  </div>
                </div>`;
            })
            .join("");

    this.modalBody.innerHTML = adminAddHtml + listHtml;

    if (isAdmin) {
      const addForm = document.getElementById("notices-add-form");
      addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        await store.commit((s) => {
          s.notices.unshift({
            id: `notice_${Date.now()}`,
            title: addForm.title.value.trim(),
            content: addForm.content.value.trim(),
            authorName: this.app.currentUser.name,
            createdAt: Date.now(),
            pinned: addForm.pinned.checked
          });
        });
        soundManager.playActionSuccess();
        showToast("Đã đăng thông cáo mới!", "success");
        this.renderNoticesModal();
      });

      this.modalBody.querySelectorAll(".notice-btn-edit").forEach((btn) => {
        btn.addEventListener("click", () => this.renderNoticesModal(btn.dataset.noticeId));
      });
      this.modalBody.querySelectorAll(".notice-cancel-edit").forEach((btn) => {
        btn.addEventListener("click", () => this.renderNoticesModal());
      });
      this.modalBody.querySelectorAll(".notice-edit-form").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          await store.commit((s) => {
            const n = s.notices.find((x) => x.id === form.dataset.noticeId);
            if (n) {
              n.title = form.title.value.trim();
              n.content = form.content.value.trim();
              n.pinned = form.pinned.checked;
            }
          });
          soundManager.playActionSuccess();
          showToast("Đã cập nhật thông cáo!", "success");
          this.renderNoticesModal();
        });
      });
      this.modalBody.querySelectorAll(".notice-btn-del").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await store.commit((s) => {
            s.notices = s.notices.filter((x) => x.id !== btn.dataset.noticeId);
          });
          soundManager.playActionSuccess();
          showToast("Đã xóa thông cáo!", "success");
          this.renderNoticesModal();
        });
      });
    }
  }

  renderAttendanceModal() {
    const isAdmin = this.app.currentUser?.role === "admin";
    const now = new Date();
    const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const formatYMD = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const formatDMY = (ymd) => {
      if (!ymd || !ymd.includes("-")) return ymd || "";
      const [y, m, d] = ymd.split("-");
      return `${d}/${m}/${y}`;
    };

    const minDateStr = formatYMD(weekAgo);
    const todayStr = getTodayDateStr();
    this.modalTitle.textContent = `🏆 Bảng Vàng Chấm Công 7 Ngày Gần Nhất`;

    const recentRecords = [...(store.state.attendance || [])]
      .filter((a) => a.date >= minDateStr)
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.timestamp || 0) - (a.timestamp || 0) || (b.checkInTime || "").localeCompare(a.checkInTime || "");
      });

    const rows =
      recentRecords.length === 0
        ? `<tr><td colspan="${isAdmin ? 5 : 4}" style="text-align:center;color:#636e72;padding:16px;">Chưa có dữ liệu chấm công trong 7 ngày gần nhất.</td></tr>`
        : recentRecords
            .map((att) => {
              const emp = store.state.employees.find((e) => e.id === att.empId);
              const dept = store.state.departments.find((d) => d.id === emp?.deptId);
              const preset = CHIBI_PRESETS[(emp?.chibiType || 0) % CHIBI_PRESETS.length];
              const startTime = emp ? store.getEmployeeStartTime(emp) : "09:00";

              let badge = `<span class="pill pill-green">✅ Đúng giờ</span>`;
              if (att.status === "early") {
                badge = `<span class="pill pill-blue">🌟 Gương mẫu đi sớm ☕</span>`;
              } else if (att.status === "late") {
                badge = `<span class="pill pill-orange">🐢 Đi trễ ${att.lateMinutes || 0} phút</span>`;
              }
              if (att.checkedOut) {
                badge += ` <span class="pill pill-gray">🏠 Check-out ${escapeHtml(att.checkOutTime || "")}</span>`;
              }

              return `
                <tr>
                  <td><strong>${preset.icon} ${escapeHtml(emp?.name || "Nhân viên đã xóa")}</strong><br><small style="color:#636e72">${escapeHtml(emp?.code || att.empId)} • ${escapeHtml(dept?.name || "-")}</small></td>
                  <td><strong>${startTime}</strong></td>
                  <td>
                    <strong>📅 ${formatDMY(att.date)}</strong><br>
                    <small>🕒 <strong>${escapeHtml(att.checkInTime || "-")}</strong> (${att.distanceMeters ?? 0}m)</small>
                  </td>
                  <td>
                    <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">
                      ${badge}
                    </div>
                  </td>
                  ${
                    isAdmin
                      ? `<td style="white-space:nowrap;"><button type="button" class="btn btn-sm btn-danger att-del-btn" data-att-id="${escapeHtml(att.id)}" data-att-label="${escapeHtml(emp?.name || att.empId)} (${formatDMY(att.date)} ${escapeHtml(att.checkInTime || "")})">🗑️ Xóa</button></td>`
                      : ""
                  }
                </tr>`;
            })
            .join("");

    this.modalBody.innerHTML = `
      <div style="margin-bottom:10px;font-size:13px;color:#495057;font-weight:700;">
        📅 Lịch sử chấm công 1 tuần gần nhất (${formatDMY(minDateStr)} → ${formatDMY(todayStr)}) • Tổng: ${recentRecords.length} lượt
      </div>
      <div class="table-wrap">
        <table class="data-table" style="font-size:12px;">
          <thead>
            <tr>
              <th>Nhân viên &amp; Phòng ban</th>
              <th>Giờ QĐ</th>
              <th>Ngày &amp; Giờ chấm công</th>
              <th>Trạng thái</th>
              ${isAdmin ? "<th>Xóa</th>" : ""}
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;

    if (isAdmin) {
      this.modalBody.querySelectorAll(".att-del-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const label = btn.dataset.attLabel || "bản ghi này";
          if (!window.confirm(`Bạn có chắc chắn muốn xóa tin chấm công của ${label}?`)) {
            return;
          }
          await store.commit((s) => {
            s.attendance = s.attendance.filter((x) => x.id !== btn.dataset.attId);
          });
          soundManager.playActionSuccess();
          showToast("Đã xóa bản ghi chấm công!", "success");
          this.renderAttendanceModal();
        });
      });
    }
  }

  renderResourcesModal(editingResourceId = null) {
    this.modalTitle.textContent = "📚 Phòng Tài Nguyên — UP MEDIA";
    const isAdmin = this.app.currentUser?.role === "admin";
    const portalUrl = store.state.settings.portalUrl || "https://upmediahcm.github.io/portal/";
    const categories = [...new Set(store.state.resources.map((r) => r.category))];

    const adminAddHtml = isAdmin
      ? `
      <form id="res-add-form" class="card-box" style="border:1.5px solid #ffd43b;background:#fffdf2;">
        <h3>➕ Giám Đốc: Thêm Link Tài Liệu Mới</h3>
        <div class="grid-2">
          <div class="form-group"><label>Tên tài liệu</label><input name="title" placeholder="VD: Quy trình Onboarding" required /></div>
          <div class="form-group"><label>Phân loại</label>
            <select name="category">
              <option>Quy trình</option><option>Mẫu báo giá</option><option>Tài nguyên dựng</option><option>Kịch bản</option><option>Khác</option>
            </select>
          </div>
          <div class="form-group"><label>Link URL</label><input name="url" type="url" placeholder="https://..." required /></div>
          <div class="form-group"><label>Mô tả ngắn</label><input name="description" placeholder="Mô tả nội dung tài liệu..." /></div>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">➕ Thêm link tài liệu</button>
      </form>`
      : "";

    const groupsHtml = categories
      .map((cat) => {
        const items = store.state.resources.filter((r) => r.category === cat);
        return `
          <div class="card-box">
            <h3>📂 ${escapeHtml(cat)}</h3>
            <div class="grid-2">
              ${items
                .map((r) => {
                  if (isAdmin && editingResourceId === r.id) {
                    return `
                      <form class="res-edit-form" data-res-id="${r.id}" style="background:#fff;padding:12px;border-radius:12px;border:2px solid var(--primary);display:flex;flex-direction:column;gap:8px;">
                        <strong style="font-size:13px;">✏️ Sửa tài liệu</strong>
                        <input name="title" value="${escapeHtml(r.title)}" placeholder="Tên tài liệu" required style="padding:6px 8px;border:1px solid #dee2e6;border-radius:8px;font-size:12px;" />
                        <select name="category" style="padding:6px 8px;border:1px solid #dee2e6;border-radius:8px;font-size:12px;">
                          ${["Quy trình", "Mẫu báo giá", "Tài nguyên dựng", "Kịch bản", "Khác"]
                            .map((c) => `<option ${c === r.category ? "selected" : ""}>${c}</option>`)
                            .join("")}
                        </select>
                        <input name="url" type="url" value="${escapeHtml(r.url)}" placeholder="https://..." required style="padding:6px 8px;border:1px solid #dee2e6;border-radius:8px;font-size:12px;" />
                        <input name="description" value="${escapeHtml(r.description || "")}" placeholder="Mô tả ngắn" style="padding:6px 8px;border:1px solid #dee2e6;border-radius:8px;font-size:12px;" />
                        <div style="display:flex;gap:6px;">
                          <button type="submit" class="btn btn-sm btn-success">💾 Lưu</button>
                          <button type="button" class="btn btn-sm btn-secondary res-cancel-edit">Hủy</button>
                        </div>
                      </form>`;
                  }
                  return `
                    <div style="background:#fff;padding:10px;border-radius:12px;border:1px solid #edf2f7;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
                      <div>
                        <strong style="font-size:13px;">${escapeHtml(r.title)}</strong>
                        <p style="font-size:12px;color:#636e72;margin-top:3px;">${escapeHtml(r.description)}</p>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                        <a class="btn btn-sm btn-primary" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">Mở tài liệu ↗</a>
                        ${
                          isAdmin
                            ? `<button type="button" class="btn btn-sm btn-secondary res-btn-edit" data-res-id="${r.id}">✏️ Sửa</button>
                               <button type="button" class="btn btn-sm btn-danger res-btn-del" data-res-id="${r.id}">🗑️ Xóa</button>`
                            : ""
                        }
                      </div>
                    </div>`;
                })
                .join("")}
            </div>
          </div>`;
      })
      .join("");

    const portalAdminBar = isAdmin
      ? `
        <form id="res-portal-form" style="display:flex;gap:8px;padding:8px 12px;background:#f8f9fa;border-top:1px solid #edf2f7;align-items:center;">
          <input name="portalUrl" type="url" value="${escapeHtml(portalUrl)}" placeholder="https://upmediahcm.github.io/portal/" required style="flex:1;padding:6px 10px;border:1px solid #dee2e6;border-radius:8px;font-size:12px;" />
          <button type="submit" class="btn btn-sm btn-primary">💾 Đổi link Portal</button>
        </form>`
      : "";

    this.modalBody.innerHTML = `
      <div class="portal-frame-box">
        <div class="portal-bar">
          <span>🌐 UP MEDIA Web Portal (${escapeHtml(portalUrl)})</span>
          <a class="btn btn-sm btn-secondary" href="${escapeHtml(portalUrl)}" target="_blank" rel="noopener noreferrer">Mở toàn màn hình ↗</a>
        </div>
        <iframe class="portal-iframe" src="${escapeHtml(portalUrl)}" title="UP MEDIA Web Portal"></iframe>
        ${portalAdminBar}
      </div>
      ${adminAddHtml}
      ${groupsHtml}`;

    if (isAdmin) {
      const addForm = document.getElementById("res-add-form");
      addForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        await store.commit((s) => {
          s.resources.push({
            id: `res_${Date.now()}`,
            title: addForm.title.value.trim(),
            category: addForm.category.value,
            url: addForm.url.value.trim(),
            description: addForm.description.value.trim()
          });
        });
        soundManager.playActionSuccess();
        showToast("Đã thêm link tài liệu mới!", "success");
        this.renderResourcesModal();
      });

      const portalForm = document.getElementById("res-portal-form");
      portalForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        await store.commit((s) => {
          s.settings.portalUrl = portalForm.portalUrl.value.trim();
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật link Web Portal!", "success");
        this.renderResourcesModal();
      });

      this.modalBody.querySelectorAll(".res-btn-edit").forEach((btn) => {
        btn.addEventListener("click", () => this.renderResourcesModal(btn.dataset.resId));
      });

      this.modalBody.querySelectorAll(".res-cancel-edit").forEach((btn) => {
        btn.addEventListener("click", () => this.renderResourcesModal());
      });

      this.modalBody.querySelectorAll(".res-edit-form").forEach((form) => {
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          const resId = form.dataset.resId;
          await store.commit((s) => {
            const item = s.resources.find((x) => x.id === resId);
            if (item) {
              item.title = form.title.value.trim();
              item.category = form.category.value;
              item.url = form.url.value.trim();
              item.description = form.description.value.trim();
            }
          });
          soundManager.playActionSuccess();
          showToast("Đã cập nhật link tài liệu!", "success");
          this.renderResourcesModal();
        });
      });

      this.modalBody.querySelectorAll(".res-btn-del").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await store.commit((s) => {
            s.resources = s.resources.filter((x) => x.id !== btn.dataset.resId);
          });
          soundManager.playActionSuccess();
          showToast("Đã xóa tài liệu!", "success");
          this.renderResourcesModal();
        });
      });
    }
  }

  renderMyTasksModal() {
    this.modalTitle.textContent = "✅ Bảng Công Việc — UP MEDIA";
    const user = this.app.currentUser;
    const tabs = `
      <div class="tabs-nav">
        <button class="tab-btn ${this.tasksTab === "mine" ? "active" : ""}" data-ttab="mine">👤 Công việc của tôi</button>
        <button class="tab-btn ${this.tasksTab === "all" ? "active" : ""}" data-ttab="all">👥 Công việc tất cả nhân viên</button>
      </div>`;

    const allTasks = [...store.state.tasks].sort(
      (a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1)
    );

    let filterBarHtml = "";
    let list = [];
    if (this.tasksTab === "mine") {
      list = allTasks.filter((t) => t.assignedTo === user.id);
    } else {
      const assignedIds = [...new Set(allTasks.map((t) => t.assignedTo).filter(Boolean))];
      if (this.tasksFilterEmpId !== "all" && !assignedIds.includes(this.tasksFilterEmpId)) {
        this.tasksFilterEmpId = "all";
      }
      const filterButtons = assignedIds
        .map((empId) => {
          const emp = store.state.employees.find((e) => e.id === empId);
          if (!emp) return "";
          const count = allTasks.filter((t) => t.assignedTo === empId).length;
          const preset = CHIBI_PRESETS[emp.chibiType % CHIBI_PRESETS.length];
          const isActive = this.tasksFilterEmpId === empId;
          return `<button type="button" class="btn btn-sm ${isActive ? "btn-primary" : "btn-secondary"} task-emp-filter-btn" data-filter-emp="${empId}">${preset.icon} ${escapeHtml(emp.name)} (${count})</button>`;
        })
        .filter(Boolean)
        .join("");

      filterBarHtml = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          <button type="button" class="btn btn-sm ${this.tasksFilterEmpId === "all" ? "btn-primary" : "btn-secondary"} task-emp-filter-btn" data-filter-emp="all">👥 Tất cả (${allTasks.length})</button>
          ${filterButtons}
        </div>`;

      list = this.tasksFilterEmpId === "all" ? allTasks : allTasks.filter((t) => t.assignedTo === this.tasksFilterEmpId);
    }

    let contentHtml = "";
    if (list.length === 0) {
      contentHtml = `<div class="card-box"><p>${
        this.tasksTab === "mine" ? "🎉 Tuyệt vời! Bạn chưa có task nào được giao." : "Chưa có công việc nào trong hệ thống."
      }</p></div>`;
    } else {
      contentHtml = list
        .map((t) => {
          const assigner = store.state.employees.find((e) => e.id === t.assignedBy);
          const assignee = store.state.employees.find((e) => e.id === t.assignedTo);
          const dept = store.state.departments.find((d) => d.id === assignee?.deptId);
          const isDone = t.status === "done";
          const isMine = t.assignedTo === user.id;
          return `
            <div class="card-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                <strong style="font-size:15px;">${escapeHtml(t.title)}</strong>
                <div style="display:flex;gap:6px;align-items:center;">
                  <span class="pill ${isDone ? "pill-green" : "pill-orange"}">${isDone ? "✅ Đã hoàn thành" : formatDeadlineCountdown(t.deadline)}</span>
                  ${
                    user.role === "admin"
                      ? `<button type="button" class="btn btn-sm btn-danger tasks-modal-del-btn" data-task-id="${t.id}" data-task-title="${escapeHtml(t.title)}">🗑️ Xóa</button>`
                      : ""
                  }
                </div>
              </div>
              <p style="font-size:13px;margin-bottom:8px;">${escapeHtml(t.description)}</p>
              <div style="font-size:12px;color:#636e72;margin-bottom:10px;">
                ${
                  this.tasksTab === "all"
                    ? `Thực hiện: <span class="task-assignee-blink">${escapeHtml(assignee?.name || "Không rõ")}</span> (${escapeHtml(dept?.name || "-")}) • `
                    : ""
                }
                Giao bởi: <strong>${escapeHtml(assigner?.name || "Quản lý")}</strong> • Hạn chót: <strong>${t.deadline ? new Date(t.deadline).toLocaleString("vi-VN") : "-"}</strong>
              </div>
              ${
                isDone
                  ? `<div style="background:#e6fcf5;padding:8px 12px;border-radius:10px;font-size:12px;">
                      <strong>Báo cáo:</strong> ${escapeHtml(t.reportNote || "Đã xong")}
                      ${t.reportLink ? ` • <a href="${escapeHtml(t.reportLink)}" target="_blank">Link sản phẩm ↗</a>` : ""}
                     </div>`
                  : isMine
                  ? `<form class="task-report-form" data-task-id="${t.id}">
                      <div class="grid-2" style="margin-bottom:8px;">
                        <input type="text" name="note" placeholder="Ghi chú hoàn thành..." required />
                        <input type="url" name="link" placeholder="Link sản phẩm bàn giao (nếu có)" />
                      </div>
                      <button type="submit" class="btn btn-sm btn-success">📤 Báo cáo hoàn thành</button>
                     </form>`
                  : `<span class="pill pill-gray">⏳ Đang thực hiện</span>`
              }
            </div>`;
        })
        .join("");
    }

    this.modalBody.innerHTML = tabs + filterBarHtml + contentHtml;

    this.modalBody.querySelectorAll("[data-ttab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.tasksTab = btn.dataset.ttab;
        this.renderMyTasksModal();
      });
    });

    this.modalBody.querySelectorAll(".task-emp-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.tasksFilterEmpId = btn.dataset.filterEmp;
        this.renderMyTasksModal();
      });
    });

    this.modalBody.querySelectorAll(".tasks-modal-del-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const title = btn.dataset.taskTitle || "công việc này";
        if (!window.confirm(`Bạn có chắc chắn muốn xóa công việc "${title}"?`)) {
          return;
        }
        await store.commit((s) => {
          s.tasks = s.tasks.filter((x) => x.id !== btn.dataset.taskId);
        });
        soundManager.playActionSuccess();
        showToast("Đã xóa công việc!", "success");
        this.renderMyTasksModal();
      });
    });

    this.modalBody.querySelectorAll(".task-report-form").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const taskId = form.dataset.taskId;
        const note = form.note.value.trim();
        const link = form.link.value.trim();
        await store.commit((s) => {
          const target = s.tasks.find((x) => x.id === taskId);
          if (target) {
            target.status = "done";
            target.reportNote = note;
            target.reportLink = link;
            target.completedAt = Date.now();
          }
        });
        showToast("Đã gửi báo cáo hoàn thành công việc!", "success");
        this.renderMyTasksModal();
      });
    });
  }

  renderManagerModal() {
    const user = this.app.currentUser;
    const dept = store.state.departments.find((d) => d.id === user.deptId);
    this.modalTitle.textContent = `🌟 Quản Lý Phòng Ban — ${dept?.name || ""}`;

    const team = store.state.employees.filter((e) => e.deptId === user.deptId);
    const deptTasks = store.state.tasks.filter((t) => t.deptId === user.deptId || t.assignedBy === user.id);

    const tabs = `
      <div class="tabs-nav">
        <button class="tab-btn ${this.managerTab === "team" ? "active" : ""}" data-mtab="team">👥 Nhân viên phòng (${team.length})</button>
        <button class="tab-btn ${this.managerTab === "assign" ? "active" : ""}" data-mtab="assign">📝 Giao việc (Task)</button>
        <button class="tab-btn ${this.managerTab === "progress" ? "active" : ""}" data-mtab="progress">📊 Tiến độ công việc (${deptTasks.length})</button>
      </div>`;

    let body = "";
    if (this.managerTab === "team") {
      body = `
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Nhân viên</th><th>Chức vụ</th><th>Giờ chuẩn</th><th>Trạng thái hôm nay</th></tr></thead>
          <tbody>
            ${team
              .map((e) => {
                const st = store.getEmployeeStatus(e);
                return `<tr>
                  <td><strong>${CHIBI_PRESETS[e.chibiType % 10].icon} ${escapeHtml(e.name)}</strong></td>
                  <td>${e.role === "manager" ? "Trưởng phòng" : "Nhân viên"}</td>
                  <td>${store.getEmployeeStartTime(e)}</td>
                  <td><span class="pill ${st === "ontime" ? "pill-green" : st === "late" ? "pill-orange" : "pill-gray"}">${st}</span></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table></div>`;
    } else if (this.managerTab === "assign") {
      body = `
        <form id="manager-assign-form" class="card-box">
          <h3>Giao việc mới cho nhân viên (cùng hoặc khác phòng ban)</h3>
          <div class="form-group">
            <label>Giao cho nhân viên</label>
            <select name="assignedTo" required>
              ${store.state.employees
                .map((e) => {
                  const empDept = store.state.departments.find((d) => d.id === e.deptId);
                  return `<option value="${e.id}">${escapeHtml(e.name)} (${escapeHtml(e.code)} • ${escapeHtml(empDept?.name || "-")})</option>`;
                })
                .join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Tiêu đề công việc</label>
            <input type="text" name="title" placeholder="VD: Dựng video recap sự kiện..." required />
          </div>
          <div class="form-group">
            <label>Nội dung chi tiết</label>
            <textarea name="description" rows="3" required></textarea>
          </div>
          <div class="form-group">
            <label>Deadline</label>
            <input type="datetime-local" name="deadline" required />
          </div>
          <button type="submit" class="btn btn-primary">🚀 Giao việc ngay</button>
        </form>`;
    } else {
      body = deptTasks
        .map((t) => {
          const emp = store.state.employees.find((e) => e.id === t.assignedTo);
          return `<div class="card-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong>${escapeHtml(t.title)}</strong>
              <div style="display:flex;gap:6px;align-items:center;">
                <span class="pill ${t.status === "done" ? "pill-green" : "pill-orange"}">${t.status === "done" ? "Hoàn thành" : formatDeadlineCountdown(t.deadline)}</span>
                <button type="button" class="btn btn-sm btn-danger mgr-del-task" data-task-id="${t.id}">🗑️ Xóa</button>
              </div>
            </div>
            <p style="font-size:12px;margin:6px 0;">Người nhận: <strong>${escapeHtml(emp?.name || "-")}</strong></p>
            ${t.reportNote ? `<p style="font-size:12px;color:#099268;">Ghi chú: ${escapeHtml(t.reportNote)}</p>` : ""}
          </div>`;
        })
        .join("") || `<p>Chưa có task nào trong phòng.</p>`;
    }

    this.modalBody.innerHTML = tabs + body;
    this.modalBody.querySelectorAll("[data-mtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.managerTab = btn.dataset.mtab;
        this.renderManagerModal();
      });
    });

    this.modalBody.querySelectorAll(".mgr-del-task").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await store.commit((s) => {
          s.tasks = s.tasks.filter((x) => x.id !== btn.dataset.taskId);
        });
        soundManager.playActionSuccess();
        showToast("Đã xóa công việc!", "success");
        this.renderManagerModal();
      });
    });

    const form = this.modalBody.querySelector("#manager-assign-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const targetEmp = store.state.employees.find((x) => x.id === form.assignedTo.value);
        await store.commit((s) => {
          s.tasks.unshift({
            id: `task_${Date.now()}`,
            title: form.title.value.trim(),
            description: form.description.value.trim(),
            assignedTo: form.assignedTo.value,
            assignedBy: user.id,
            deptId: targetEmp?.deptId || user.deptId,
            deadline: form.deadline.value,
            status: "pending",
            reportNote: "",
            reportLink: "",
            createdAt: Date.now(),
            completedAt: null
          });
        });
        showToast("Đã giao việc thành công!", "success");
        this.managerTab = "progress";
        this.renderManagerModal();
      });
    }
  }

  renderAdminModal() {
    this.modalTitle.textContent = "⚙️ Bảng Quản Trị Giám Đốc — UP MEDIA";
    const tabs = `
      <div class="tabs-nav">
        <button class="tab-btn ${this.adminTab === "staff" ? "active" : ""}" data-atab="staff">👥 Nhân sự &amp; Chibi</button>
        <button class="tab-btn ${this.adminTab === "depts" ? "active" : ""}" data-atab="depts">🏢 Phòng ban &amp; Giờ</button>
        <button class="tab-btn ${this.adminTab === "gps" ? "active" : ""}" data-atab="gps">📍 GPS Công ty</button>
        <button class="tab-btn ${this.adminTab === "tasks" ? "active" : ""}" data-atab="tasks">📝 Giao việc</button>
        <button class="tab-btn ${this.adminTab === "content" ? "active" : ""}" data-atab="content">📢 Thông cáo &amp; Tài nguyên</button>
      </div>`;

    let body = "";
    const s = store.state;

    if (this.adminTab === "staff") {
      const me = this.app.currentUser;
      const myPreset = CHIBI_PRESETS[(me?.chibiType || 0) % 10];
      const myGender = me?.gender || myPreset.gender;
      const candidates = s.employees.filter((e) => e.id !== me?.id);
      body = `
        <form id="admin-director-profile" class="card-box" style="border:2px solid #ffd43b;background:#fffdf2;">
          <h3>👑 Tùy Chỉnh Nhân Vật &amp; Giới Tính Giám Đốc</h3>
          <div class="grid-3">
            <div class="form-group">
              <label>Tên hiển thị Giám Đốc</label>
              <input name="name" value="${escapeHtml(me?.name || "")}" required />
            </div>
            <div class="form-group">
              <label>Giới tính nhân vật</label>
              <select name="gender">
                <option value="female" ${myGender === "female" ? "selected" : ""}>👩🏻 Nữ</option>
                <option value="male" ${myGender === "male" ? "selected" : ""}>👨🏻 Nam</option>
              </select>
            </div>
            <div class="form-group">
              <label>Mẫu nhân vật Chibi</label>
              <select name="chibiType">
                ${CHIBI_PRESETS.map((p) => `<option value="${p.id}" ${p.id === (me?.chibiType ?? 4) ? "selected" : ""}>${p.icon} ${p.label}</option>`).join("")}
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">💾 Lưu nhân vật Giám Đốc</button>
        </form>

        <form id="admin-appoint-director" class="card-box" style="border:1.5px solid #d0bfff;background:#f8f5ff;">
          <h3>🎖️ Bổ Nhiệm Giám Đốc Mới</h3>
          <div class="grid-3">
            <div class="form-group">
              <label>Chọn nhân sự bổ nhiệm</label>
              <select name="targetEmpId" required>
                ${candidates.map((e) => `<option value="${e.id}">${escapeHtml(e.name)} (${escapeHtml(e.code)} • ${e.role})</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label>Chức vụ của bạn sau khi chuyển giao</label>
              <select name="oldAdminNextRole">
                <option value="admin">Giữ đồng Giám đốc (admin)</option>
                <option value="manager">Chuyển thành Trưởng phòng</option>
                <option value="staff">Chuyển thành Nhân viên</option>
              </select>
            </div>
            <div class="form-group" style="display:flex;align-items:flex-end;">
              <button type="submit" class="btn btn-primary btn-sm" style="width:100%;">👑 Bổ nhiệm Giám Đốc</button>
            </div>
          </div>
        </form>

        <form id="admin-add-emp" class="card-box">
          <h3>➕ Thêm Nhân Viên Mới</h3>
          <div class="grid-3">
            <div class="form-group"><label>Mã NV</label><input name="code" placeholder="UP009" required /></div>
            <div class="form-group"><label>Họ tên</label><input name="name" placeholder="Tên nhân viên" required /></div>
            <div class="form-group"><label>Email (tùy chọn)</label><input name="email" type="email" placeholder="ten@upmedia.vn (không bắt buộc)" /></div>
            <div class="form-group"><label>Mật khẩu</label><input name="password" value="123" required /></div>
            <div class="form-group"><label>Phòng ban</label>
              <select name="deptId">${s.departments.map((d) => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("")}</select>
            </div>
            <div class="form-group"><label>Chức vụ</label>
              <select name="role"><option value="staff">Nhân viên</option><option value="manager">Trưởng phòng</option><option value="admin">Giám đốc</option></select>
            </div>
            <div class="form-group"><label>Tạo hình Chibi (10 kiểu)</label>
              <select name="chibiType">${CHIBI_PRESETS.map((p) => `<option value="${p.id}">${p.icon} ${p.label}</option>`).join("")}</select>
            </div>
            <div class="form-group"><label>Bàn làm việc (ưu tiên bàn trống)</label>
              <select name="deskId">${(() => {
                const occ = new Set(s.employees.map((e) => e.deskId));
                const desks = s.officeLayout.desks || [];
                const firstFree = desks.find((d) => !occ.has(d.id))?.id || "";
                return desks
                  .map(
                    (d) =>
                      `<option value="${d.id}" ${d.id === firstFree ? "selected" : ""}>${d.id} (${d.deptId})${
                        occ.has(d.id) ? " — Đã có người" : " — Trống"
                      }</option>`
                  )
                  .join("");
              })()}</select>
            </div>
            <div class="form-group"><label>Giờ làm riêng (Từ)</label>
              <select name="customStartTime">${this.buildTimeSelectOptions("", true, "Theo phòng ban")}</select>
            </div>
            <div class="form-group"><label>Giờ tan làm (Đến)</label>
              <select name="customEndTime">${this.buildTimeSelectOptions("", true, "Theo phòng ban")}</select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Lưu nhân viên mới</button>
        </form>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>NV &amp; Mật khẩu</th><th>Phòng / Chức vụ</th><th>Giờ làm việc (Từ → Đến)</th><th>Chibi</th><th>Xóa</th></tr></thead>
          <tbody>
            ${s.employees
              .map((e) => {
                const dept = s.departments.find((d) => d.id === e.deptId);
                const preset = CHIBI_PRESETS[e.chibiType % 10];
                const st = store.getEmployeeStatus(e);
                const statusText = st === "checked_out" ? "🏠 Check-out" : "🟢 Online";
                return `<tr>
                  <td>
                    <strong>${escapeHtml(e.name)}</strong><br>
                    <small>${escapeHtml(e.code)} • ${statusText}</small><br>
                    <small>🔑 MK: <code style="background:#f1f3f5;padding:1px 5px;border-radius:4px;">${escapeHtml(e.password)}</code></small>
                  </td>
                  <td>
                    <select class="emp-dept-select" data-emp-id="${e.id}" style="padding:4px 6px;border-radius:8px;border:1px solid #dfe6e9;margin-bottom:4px;width:100%;">
                      ${s.departments.map((d) => `<option value="${d.id}" ${d.id === e.deptId ? "selected" : ""}>${escapeHtml(d.name)}</option>`).join("")}
                    </select>
                    <select class="emp-role-select" data-emp-id="${e.id}" style="padding:4px 6px;border-radius:8px;border:1px solid #dfe6e9;width:100%;">
                      <option value="staff" ${e.role === "staff" ? "selected" : ""}>🎀 Nhân viên</option>
                      <option value="manager" ${e.role === "manager" ? "selected" : ""}>🌟 Trưởng phòng</option>
                      <option value="admin" ${e.role === "admin" ? "selected" : ""}>👑 Giám đốc</option>
                    </select>
                  </td>
                  <td>
                    <div style="display:flex;gap:4px;align-items:center;">
                      <select class="emp-start-select" data-emp-id="${e.id}" style="padding:4px;border-radius:8px;border:1px solid #dfe6e9;">
                        ${this.buildTimeSelectOptions(e.customStartTime || "", true, `MĐ (${dept?.defaultStartTime || "09:00"})`)}
                      </select>
                      <span>→</span>
                      <select class="emp-end-select" data-emp-id="${e.id}" style="padding:4px;border-radius:8px;border:1px solid #dfe6e9;">
                        ${this.buildTimeSelectOptions(e.customEndTime || "", true, `MĐ (${dept?.defaultEndTime || "16:00"})`)}
                      </select>
                    </div>
                  </td>
                  <td>${preset.icon} ${preset.label}</td>
                  <td>${e.id !== this.app.currentUser.id ? `<button class="btn btn-sm btn-danger btn-del-emp" data-id="${e.id}">🗑️</button>` : "—"}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table></div>`;
    } else if (this.adminTab === "depts") {
      body = `
        <form id="admin-add-dept" class="card-box">
          <h3>➕ Thêm Phòng Ban Mới</h3>
          <div class="grid-3">
            <div class="form-group"><label>Tên phòng ban</label><input name="name" placeholder="VD: Phòng Thiết Kế" required /></div>
            <div class="form-group"><label>Từ giờ</label><select name="defaultStartTime">${this.buildTimeSelectOptions("09:00", false)}</select></div>
            <div class="form-group"><label>Đến giờ (Tự check-out)</label><select name="defaultEndTime">${this.buildTimeSelectOptions("16:00", false)}</select></div>
            <div class="form-group"><label>Màu sắc</label><input name="color" type="color" value="#74b9ff" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Thêm phòng ban</button>
        </form>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Phòng ban</th><th>Giờ làm việc (Từ → Đến)</th><th>Xóa</th></tr></thead>
          <tbody>
            ${s.departments
              .map(
                (d) => `<tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <select class="dept-start-select" data-dept-id="${d.id}" style="padding:4px 8px;border-radius:8px;border:1px solid #dfe6e9;">${this.buildTimeSelectOptions(d.defaultStartTime || "09:00", false)}</select>
                    <span>→</span>
                    <select class="dept-end-select" data-dept-id="${d.id}" style="padding:4px 8px;border-radius:8px;border:1px solid #dfe6e9;">${this.buildTimeSelectOptions(d.defaultEndTime || "16:00", false)}</select>
                  </div>
                </td>
                <td><button class="btn btn-sm btn-danger btn-del-dept" data-id="${d.id}">🗑️</button></td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table></div>`;
    } else if (this.adminTab === "gps") {
      const sim = s.settings.simulatedGpsMeters;
      body = `
        <form id="admin-gps-form" class="card-box">
          <h3>📍 Tọa độ Trụ Sở UP MEDIA</h3>
          <div class="grid-3">
            <div class="form-group"><label>Latitude (Vĩ độ)</label><input name="lat" type="number" step="any" value="${s.settings.companyLat}" required /></div>
            <div class="form-group"><label>Longitude (Kinh độ)</label><input name="lng" type="number" step="any" value="${s.settings.companyLng}" required /></div>
            <div class="form-group"><label>Bán kính hợp lệ (m)</label><input name="radius" type="number" value="${s.settings.radiusMeters}" required /></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary btn-sm">💾 Lưu tọa độ</button>
            <button type="button" id="btn-use-current-gps" class="btn btn-secondary btn-sm">📡 Lấy vị trí hiện tại làm tọa độ công ty</button>
          </div>
        </form>
        <div class="card-box">
          <h3>🧪 Chế độ Giả lập GPS cho Admin (Test chấm công từ xa)</h3>
          <p style="font-size:12px;color:#636e72;margin-bottom:10px;">Hiện tại: <strong>${sim === null ? "GPS Thật từ trình duyệt" : `Giả lập cách công ty ${sim}m`}</strong></p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm ${sim === 10 ? "btn-primary" : "btn-secondary"} btn-sim-gps" data-sim="10">✅ Giả lập 10m (Hợp lệ)</button>
            <button class="btn btn-sm ${sim === 200 ? "btn-primary" : "btn-secondary"} btn-sim-gps" data-sim="200">🚫 Giả lập 200m (Ngoài vùng)</button>
            <button class="btn btn-sm ${sim === null ? "btn-primary" : "btn-secondary"} btn-sim-gps" data-sim="real">📡 Dùng GPS Thật</button>
          </div>
        </div>`;
    } else if (this.adminTab === "tasks") {
      body = `
        <form id="admin-task-form" class="card-box">
          <h3>📝 Giao Việc Cho Nhân Viên / Trưởng Phòng</h3>
          <div class="grid-2">
            <div class="form-group"><label>Người nhận</label>
              <select name="assignedTo">${s.employees.map((e) => `<option value="${e.id}">${escapeHtml(e.name)} (${e.role})</option>`).join("")}</select>
            </div>
            <div class="form-group"><label>Deadline</label><input type="datetime-local" name="deadline" required /></div>
          </div>
          <div class="form-group"><label>Tiêu đề</label><input name="title" required /></div>
          <div class="form-group"><label>Mô tả chi tiết</label><textarea name="description" rows="2" required></textarea></div>
          <button type="submit" class="btn btn-primary btn-sm">🚀 Giao việc</button>
        </form>
        ${s.tasks
          .map((t) => {
            const emp = s.employees.find((e) => e.id === t.assignedTo);
            return `<div class="card-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(t.title)}</strong> → ${escapeHtml(emp?.name || "-")}
                <span class="pill ${t.status === "done" ? "pill-green" : "pill-orange"}" style="margin-left:8px;">${t.status === "done" ? "Hoàn thành" : formatDeadlineCountdown(t.deadline)}</span>
              </div>
              <button type="button" class="btn btn-sm btn-danger admin-del-task" data-task-id="${t.id}">🗑️ Xóa</button>
            </div>`;
          })
          .join("")}`;
    } else {
      body = `
        <form id="admin-notice-form" class="card-box">
          <h3>📢 Đăng Thông Cáo Mới</h3>
          <div class="form-group"><label>Tiêu đề</label><input name="title" required /></div>
          <div class="form-group"><label>Nội dung</label><textarea name="content" rows="2" required></textarea></div>
          <button type="submit" class="btn btn-primary btn-sm">Đăng thông cáo</button>
        </form>
        <form id="admin-portal-form" class="card-box">
          <h3>🌐 Link UP MEDIA Web Portal</h3>
          <div style="display:flex;gap:8px;">
            <input name="portalUrl" type="url" value="${escapeHtml(s.settings.portalUrl)}" required style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #dfe6e9;" />
            <button type="submit" class="btn btn-primary btn-sm">Cập nhật</button>
          </div>
        </form>
        <form id="admin-resource-form" class="card-box">
          <h3>📚 Thêm Tài Liệu Phòng Tài Nguyên</h3>
          <div class="grid-2">
            <div class="form-group"><label>Tên tài liệu</label><input name="title" required /></div>
            <div class="form-group"><label>Phân loại</label>
              <select name="category"><option>Quy trình</option><option>Mẫu báo giá</option><option>Tài nguyên dựng</option><option>Kịch bản</option><option>Khác</option></select>
            </div>
            <div class="form-group"><label>Link URL</label><input name="url" type="url" required /></div>
            <div class="form-group"><label>Mô tả ngắn</label><input name="description" /></div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">+ Thêm tài liệu</button>
        </form>
        <button id="btn-reset-demo" class="btn btn-danger btn-sm">🔄 Khôi phục dữ liệu Demo mặc định</button>`;
    }

    this.modalBody.innerHTML = tabs + body;
    this.bindAdminEvents();
  }

  bindAdminEvents() {
    this.modalBody.querySelectorAll("[data-atab]").forEach((b) => {
      b.addEventListener("click", () => {
        this.adminTab = b.dataset.atab;
        this.renderAdminModal();
      });
    });

    const dirForm = this.modalBody.querySelector("#admin-director-profile");
    dirForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        const me = s.employees.find((x) => x.id === this.app.currentUser?.id);
        if (me) {
          me.name = dirForm.name.value.trim() || me.name;
          me.gender = dirForm.gender.value;
          me.chibiType = Number(dirForm.chibiType.value);
        }
      });
      soundManager.playActionSuccess();
      showToast("Đã cập nhật nhân vật & giới tính Giám Đốc!", "success");
      this.renderAdminModal();
    });

    const appointForm = this.modalBody.querySelector("#admin-appoint-director");
    appointForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const targetId = appointForm.targetEmpId.value;
      const oldNextRole = appointForm.oldAdminNextRole.value;
      let appointedName = "";
      await store.commit((s) => {
        const target = s.employees.find((x) => x.id === targetId);
        const me = s.employees.find((x) => x.id === this.app.currentUser?.id);
        if (target) {
          target.role = "admin";
          target.deptId = "director";
          const dirDesk = (s.officeLayout?.desks || []).find((d) => d.deptId === "director");
          if (dirDesk) target.deskId = dirDesk.id;
          appointedName = target.name;
        }
        if (me && oldNextRole !== "admin") {
          me.role = oldNextRole;
        }
      });
      soundManager.playActionSuccess();
      showToast(`Đã bổ nhiệm ${appointedName} làm Giám Đốc mới!`, "success");
      this.renderAdminModal();
    });

    const addEmpForm = this.modalBody.querySelector("#admin-add-emp");
    addEmpForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        const occupied = new Set(s.employees.map((x) => x.deskId));
        const desks = s.officeLayout?.desks || [];
        let chosenDeskId = addEmpForm.deskId.value;
        if (occupied.has(chosenDeskId)) {
          const freeInDept = desks.find((d) => d.deptId === addEmpForm.deptId.value && !occupied.has(d.id));
          const anyFree = desks.find((d) => !occupied.has(d.id));
          if (freeInDept) chosenDeskId = freeInDept.id;
          else if (anyFree) chosenDeskId = anyFree.id;
        }
        s.employees.push({
          id: `emp_${Date.now()}`,
          code: addEmpForm.code.value.trim(),
          name: addEmpForm.name.value.trim(),
          email: addEmpForm.email.value.trim(),
          password: addEmpForm.password.value,
          deptId: addEmpForm.deptId.value,
          role: addEmpForm.role.value,
          chibiType: Number(addEmpForm.chibiType.value),
          deskId: chosenDeskId,
          customStartTime: addEmpForm.customStartTime.value,
          customEndTime: addEmpForm.customEndTime.value
        });
      });
      showToast("Đã thêm nhân viên mới!", "success");
      this.renderAdminModal();
    });

    this.modalBody.querySelectorAll(".emp-dept-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const emp = s.employees.find((x) => x.id === sel.dataset.empId);
          if (emp) {
            emp.deptId = sel.value;
            const occupied = new Set(s.employees.filter((x) => x.id !== emp.id).map((x) => x.deskId));
            const matchingDesk =
              (s.officeLayout?.desks || []).find((d) => d.deptId === sel.value && !occupied.has(d.id)) ||
              (s.officeLayout?.desks || []).find((d) => d.deptId === sel.value);
            if (matchingDesk) emp.deskId = matchingDesk.id;
          }
        });
        soundManager.playActionSuccess();
        showToast("Đã đổi phòng ban & vị trí bàn làm việc của nhân viên!", "success");
        this.renderAdminModal();
      });
    });

    this.modalBody.querySelectorAll(".emp-role-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const emp = s.employees.find((x) => x.id === sel.dataset.empId);
          if (emp) emp.role = sel.value;
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật chức vụ nhân viên!", "success");
        this.renderAdminModal();
      });
    });

    this.modalBody.querySelectorAll(".emp-start-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const emp = s.employees.find((x) => x.id === sel.dataset.empId);
          if (emp) emp.customStartTime = sel.value;
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật giờ vào làm của nhân viên!", "success");
      });
    });

    this.modalBody.querySelectorAll(".emp-end-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const emp = s.employees.find((x) => x.id === sel.dataset.empId);
          if (emp) emp.customEndTime = sel.value;
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật giờ tự động check-out của nhân viên!", "success");
      });
    });

    this.modalBody.querySelectorAll(".btn-del-emp").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await store.commit((s) => {
          s.employees = s.employees.filter((x) => x.id !== btn.dataset.id);
        });
        this.renderAdminModal();
      });
    });

    const addDeptForm = this.modalBody.querySelector("#admin-add-dept");
    addDeptForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        s.departments.push({
          id: `dept_${Date.now()}`,
          name: addDeptForm.name.value.trim(),
          defaultStartTime: addDeptForm.defaultStartTime.value,
          defaultEndTime: addDeptForm.defaultEndTime.value,
          color: addDeptForm.color.value
        });
      });
      showToast("Đã thêm phòng ban!", "success");
      this.renderAdminModal();
    });

    this.modalBody.querySelectorAll(".dept-start-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const d = s.departments.find((x) => x.id === sel.dataset.deptId);
          if (d) d.defaultStartTime = sel.value;
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật giờ vào làm phòng ban!", "success");
      });
    });

    this.modalBody.querySelectorAll(".dept-end-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        await store.commit((s) => {
          const d = s.departments.find((x) => x.id === sel.dataset.deptId);
          if (d) d.defaultEndTime = sel.value;
        });
        soundManager.playActionSuccess();
        showToast("Đã cập nhật giờ check-out phòng ban!", "success");
      });
    });

    this.modalBody.querySelectorAll(".btn-del-dept").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await store.commit((s) => {
          s.departments = s.departments.filter((x) => x.id !== btn.dataset.id);
        });
        this.renderAdminModal();
      });
    });

    const gpsForm = this.modalBody.querySelector("#admin-gps-form");
    gpsForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        s.settings.companyLat = Number(gpsForm.lat.value);
        s.settings.companyLng = Number(gpsForm.lng.value);
        s.settings.radiusMeters = Number(gpsForm.radius.value) || 50;
      });
      showToast("Đã lưu tọa độ GPS công ty!", "success");
      this.app.refreshGps();
    });

    this.modalBody.querySelector("#btn-use-current-gps")?.addEventListener("click", async () => {
      try {
        const pos = await getBrowserLocation();
        await store.commit((s) => {
          s.settings.companyLat = pos.lat;
          s.settings.companyLng = pos.lng;
        });
        showToast(`Đã đặt trụ sở tại (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)})`, "success");
        this.renderAdminModal();
        this.app.refreshGps();
      } catch {
        showToast("Không thể lấy vị trí hiện tại từ trình duyệt.", "warn");
      }
    });

    this.modalBody.querySelectorAll(".btn-sim-gps").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const val = btn.dataset.sim === "real" ? null : Number(btn.dataset.sim);
        await store.commit((s) => {
          s.settings.simulatedGpsMeters = val;
        });
        showToast(val === null ? "Đã bật GPS thật" : `Đang giả lập GPS ${val}m`, "success");
        this.renderAdminModal();
        this.app.refreshGps();
      });
    });

    const taskForm = this.modalBody.querySelector("#admin-task-form");
    taskForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const targetEmp = store.state.employees.find((x) => x.id === taskForm.assignedTo.value);
      await store.commit((s) => {
        s.tasks.unshift({
          id: `task_${Date.now()}`,
          title: taskForm.title.value.trim(),
          description: taskForm.description.value.trim(),
          assignedTo: taskForm.assignedTo.value,
          assignedBy: this.app.currentUser.id,
          deptId: targetEmp?.deptId || "media",
          deadline: taskForm.deadline.value,
          status: "pending",
          reportNote: "",
          reportLink: "",
          createdAt: Date.now(),
          completedAt: null
        });
      });
      showToast("Đã giao việc!", "success");
      this.renderAdminModal();
    });

    this.modalBody.querySelectorAll(".admin-del-task").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await store.commit((s) => {
          s.tasks = s.tasks.filter((x) => x.id !== btn.dataset.taskId);
        });
        soundManager.playActionSuccess();
        showToast("Đã xóa công việc!", "success");
        this.renderAdminModal();
      });
    });

    const noticeForm = this.modalBody.querySelector("#admin-notice-form");
    noticeForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        s.notices.unshift({
          id: `notice_${Date.now()}`,
          title: noticeForm.title.value.trim(),
          content: noticeForm.content.value.trim(),
          authorName: this.app.currentUser.name,
          createdAt: Date.now(),
          pinned: false
        });
      });
      showToast("Đã đăng thông cáo mới!", "success");
      this.renderAdminModal();
    });

    const portalForm = this.modalBody.querySelector("#admin-portal-form");
    portalForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        s.settings.portalUrl = portalForm.portalUrl.value.trim();
      });
      showToast("Đã cập nhật link Web Portal!", "success");
    });

    const resForm = this.modalBody.querySelector("#admin-resource-form");
    resForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.commit((s) => {
        s.resources.push({
          id: `res_${Date.now()}`,
          title: resForm.title.value.trim(),
          category: resForm.category.value,
          url: resForm.url.value.trim(),
          description: resForm.description.value.trim()
        });
      });
      showToast("Đã thêm tài liệu vào Phòng Tài Nguyên!", "success");
      this.renderAdminModal();
    });

    this.modalBody.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
      await store.resetDemoData();
      showToast("Đã khôi phục dữ liệu Demo!", "success");
      this.renderAdminModal();
    });
  }
}
