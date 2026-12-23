import {
  MAX_SHARE_PHOTOS, createTreeShare, requestTreeShare, treeShareIdentity, treeShareUrl,
} from '../storage/TreeShare.js';
import { renderTreeSharePoster } from './TreeSharePoster.js';

const SHARER_NAME_KEY = 'galaxy_tree_sharer_name';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function createUploadNoticeCard() {
  const card = element('div', '', 'tree-share-uploading-card');
  const head = element('div', '', 'tree-share-uploading-head');
  const spinner = element('span', '', 'tree-share-spinner');
  spinner.setAttribute('aria-hidden', 'true');
  const progress = element('span', 'Đang chuẩn bị tải lên…', 'tree-share-uploading-progress');
  head.append(spinner, progress);

  const notice = element('section', '', 'tree-share-notice');
  notice.append(
    element('strong', 'Nguồn và bản quyền', 'tree-share-notice-title'),
    element('p', 'Cảm ơn bạn đã trải nghiệm dự án này! Nếu thích, hãy tặng một Star ⭐ để ủng hộ tác giả!'),
  );

  const tutorial = element('p');
  tutorial.append(
    'Xem bản trình diễn và hướng dẫn, trên Douyin của tác giả: ',
    element('strong', 'Vvxxx1223', 'tree-share-notice-accent'),
    ', tại đây có hướng dẫn chi tiết. ',
  );

  const copyright = element('p');
  copyright.append(
    element('strong', 'Tác giả gốc: ', 'tree-share-notice-accent'),
    'Mã nguồn và thiết kế tương tác do tác giả tự thực hiện. Khi chuyển thể, đăng lại, làm video hoặc sử dụng dự án, vui lòng ghi rõ tác giả và nguồn (kho GitHub github.com/zwxll/galaxy-christmas-tree và Douyin Vvxxx1223). Không xóa tên tác giả, bán lại hoặc dùng thương mại trái phép. Tác giả bảo lưu mọi quyền. ',
  );

  notice.append(tutorial, copyright);
  card.append(head, notice);
  return { card, progress };
}

function button(text, onClick, className = 'tool-btn') {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function loadSharerName() {
  try {
    return localStorage.getItem(SHARER_NAME_KEY) || '';
  } catch {
    return '';
  }
}

function saveSharerName(name) {
  try {
    if (name) localStorage.setItem(SHARER_NAME_KEY, name);
    else localStorage.removeItem(SHARER_NAME_KEY);
  } catch {
    // 忽略本地存储异常
  }
}

export function isMobileDevice(win = globalThis.window, nav = globalThis.navigator) {
  const ua = nav?.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(ua)) return true;
  return Boolean(win?.matchMedia?.('(pointer: coarse)')?.matches);
}

function canvasToBlob(canvas, type, quality) {
  if (!canvas?.toBlob) return Promise.resolve(null);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), type, quality);
  });
}

export function canShareImageFile(file, nav = globalThis.navigator) {
  if (!file || typeof nav?.share !== 'function') return false;
  if (typeof nav.canShare !== 'function') return true;
  try {
    return Boolean(nav.canShare({ files: [file] }));
  } catch {
    return false;
  }
}

export function savePosterImage({
  blob,
  file,
  filename,
  mobile = isMobileDevice(),
  nav = globalThis.navigator,
  doc = globalThis.document,
  urlApi = globalThis.URL,
}) {
  if (mobile) {
    if (canShareImageFile(file, nav)) {
      const sharePromise = nav.share({ files: [file] });
      return Promise.resolve(sharePromise).then(
        () => ({ outcome: 'shared', message: 'Đã mở menu lưu, kiểm tra poster trong thư viện ảnh. ' }),
        (err) =>
          err?.name === 'AbortError'
            ? { outcome: 'cancelled', message: 'Đã hủy lưu, nhấn giữ poster rồi chọn “Lưu vào Ảnh”. ' }
            : { outcome: 'long-press', message: 'Trình duyệt không hỗ trợ lưu trực tiếp, nhấn giữ poster rồi chọn “Lưu vào Ảnh / Lưu ảnh”. ' }
      );
    }
    return Promise.resolve({
      outcome: 'long-press',
      message: 'Nhấn giữ poster, chọn “Lưu vào thư viện / Lưu vào Ảnh”. ',
    });
  }

  if (!blob) {
    return Promise.resolve({ outcome: 'error', message: 'Không xuất được poster, nhấp chuột phải để lưu' });
  }
  const href = urlApi.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = href;
  a.download = filename;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => urlApi.revokeObjectURL(href), 15000);
  return Promise.resolve({ outcome: 'downloaded', message: 'Đã bắt đầu tải poster. ' });
}

export class TreeShareDialog {
  constructor(getTree) {
    this.getTree = getTree;
    this.dialog = document.getElementById('tree-share-dialog');
    this.title = document.getElementById('tree-share-title');
    this.content = document.getElementById('tree-share-content');
    this.status = document.getElementById('tree-share-status');
    this.closeButton = document.getElementById('tree-share-close');
    this.dialog.addEventListener('cancel', (event) => {
      if (this.closeButton.disabled) event.preventDefault();
    });
    document.getElementById('btn-tree-share').addEventListener('click', () => this.selectPhotos());
    document.getElementById('btn-tree-share-manage').addEventListener('click', () => {
      this.open('Quản lý liên kết');
      this.manage();
    });
  }

  open(title) {
    this.title.textContent = title;
    this.content.replaceChildren();
    this.status.textContent = '';
    if (!this.dialog.open) this.dialog.showModal();
  }

  selectPhotos() {
    this.open('Chia sẻ cây thông');
    const tree = this.getTree();
    const note = element('p', 'Chủ đề, lời chúc và ảnh đã chọn (tùy chọn) sẽ được dùng để tạo poster. Ai có liên kết hoặc mã QR đều xem được. ', 'photo-modal-tip');
    const sharerField = element('label', '', 'blessing-field');
    sharerField.append(element('span', 'Tên người chia sẻ (không bắt buộc, in trên poster)'));
    const sharerInput = element('input', '', 'blessing-input');
    sharerInput.type = 'text';
    sharerInput.maxLength = 24;
    sharerInput.placeholder = 'Ví dụ: Tên của bạn / Minh Quân';
    sharerInput.value = loadSharerName();
    sharerField.append(sharerInput);

    const grid = element('div', '', 'photo-grid tree-share-selection');
    const choices = tree.photos.map((src, index) => {
      const card = element('label', '', 'photo-thumb-card');
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', 'Chọn ảnh số ' + (index + 1) + ' ảnh');
      checkbox.checked = index < MAX_SHARE_PHOTOS;
      const img = element('img');
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      card.append(img, checkbox);
      grid.append(card);
      return checkbox;
    });
    const form = element('div', '', 'tree-share-form');
    const actions = element('div', '', 'photo-modal-actions');
    const submit = button('Tải ảnh lên và tạo poster', async () => {
      const photos = tree.photos.filter((_, index) => choices[index].checked);
      const sharerName = sharerInput.value.trim();
      saveSharerName(sharerName);
      submit.disabled = this.closeButton.disabled = sharerInput.disabled = true;
      choices.forEach((choice) => { choice.disabled = true; });
      const { card, progress } = createUploadNoticeCard();
      form.classList.add('hidden');
      this.content.append(card);
      this.status.textContent = '';
      try {
        const treeCanvas = tree.captureTree?.();
        const id = await createTreeShare({ ...tree, photos }, {
          onProgress: (message) => { progress.textContent = message; },
        });
        await this.showLink(id, {
          greeting: tree.greeting,
          blessing: tree.blessing,
          sharerName,
          themeId: tree.themeId,
          photoCount: photos.length,
          treeCanvas,
        });
      } catch (error) {
        card.remove();
        form.classList.remove('hidden');
        this.status.textContent = error.message;
      } finally {
        this.closeButton.disabled = sharerInput.disabled = false;
        choices.forEach((choice) => { choice.disabled = false; });
        submit.disabled = false;
      }
    }, 'tool-btn active');
    const update = () => {
      const count = choices.filter((choice) => choice.checked).length;
      if (!tree.photos.length) {
        this.status.textContent = 'Bạn chưa thêm ảnh · vẫn có thể chia sẻ cây thông và lời chúc';
      } else if (!count) {
        this.status.textContent = 'Đã chọn 0 ảnh · Chỉ chia sẻ cây thông và lời chúc';
      } else {
        this.status.textContent = 'Đã chọn ' + count + ' ảnh · Tối đa ' + MAX_SHARE_PHOTOS + ' ảnh';
      }
      submit.textContent = count > 0 ? 'Tải ảnh lên và tạo poster' : 'Tạo poster chia sẻ';
      submit.disabled = count > MAX_SHARE_PHOTOS;
    };
    grid.addEventListener('change', update);
    actions.append(submit);
    if (tree.photos.length) {
      form.append(note, sharerField, grid, actions);
    } else {
      form.append(note, sharerField, actions);
    }
    this.content.append(form);
    update();
  }

  async showLink(shareId, meta = {}) {
    this.open('Poster cây thông');
    const url = treeShareUrl(shareId);
    const note = element('p', 'Gửi poster cho bạn bè, họ có thể quét mã để xem cây thông và ảnh. ', 'photo-modal-tip');
    const field = element('input', '', 'blessing-input tree-share-link');
    field.readOnly = true;
    field.value = url;
    field.setAttribute('aria-label', 'Liên kết chia sẻ');
    field.addEventListener('focus', () => field.select());
    const actions = element('div', '', 'photo-modal-actions');
    const open = element('a', 'Mở trang', 'tool-btn');
    open.href = url;
    open.target = '_blank';
    open.rel = 'noopener';
    actions.append(button('Sao chép liên kết', async () => {
      try {
        await navigator.clipboard.writeText(url);
        this.status.textContent = 'Đã sao chép';
      } catch {
        field.focus();
        this.status.textContent = 'Hãy sao chép liên kết đã chọn';
      }
    }), open);
    this.content.append(note, field, actions);
    this.status.textContent = 'Đang tạo poster…';
    try {
      const tree = this.getTree();
      const canvas = await renderTreeSharePoster({
        treeCanvas: meta.treeCanvas ?? tree.captureTree?.(),
        greeting: meta.greeting ?? tree.greeting,
        blessing: meta.blessing ?? tree.blessing,
        sharerName: meta.sharerName ?? loadSharerName(),
        themeId: meta.themeId ?? tree.themeId,
        photoCount: meta.photoCount ?? tree.photos.length,
        shareUrl: url,
      });
      const mobile = isMobileDevice();
      const mimeType = mobile ? 'image/jpeg' : 'image/png';
      const quality = mobile ? 0.95 : undefined;
      const filename = mobile ? 'Poster Cây thông Ngân Hà.jpg' : 'Poster Cây thông Ngân Hà.png';

      const image = element('img', '', 'tree-share-poster');
      image.src = canvas.toDataURL(mimeType, quality);
      image.alt = 'Poster Cây thông Ngân Hà';

      const posterBlob = await canvasToBlob(canvas, mimeType, quality);
      const posterFile =
        posterBlob && typeof File !== 'undefined'
          ? new File([posterBlob], filename, { type: mimeType })
          : null;
      const mobileCanShare = mobile && canShareImageFile(posterFile);
      const saveLabel = !mobile ? 'Lưu poster' : mobileCanShare ? 'Lưu vào thư viện' : 'Nhấn giữ để lưu ảnh';

      const saveBtn = button(saveLabel, async () => {
        const result = await savePosterImage({
          blob: posterBlob,
          file: posterFile,
          filename,
          mobile,
        });
        this.status.textContent = result.message;
        if (result.outcome === 'long-press') {
          image.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        }
      }, 'tool-btn active');

      note.after(image);
      actions.prepend(saveBtn);
      if (mobile) {
        note.textContent = mobileCanShare
          ? 'chọn “Lưu vào thư viện” rồi chọn “Lưu hình ảnh”,  hoặc nhấn giữ poster để lưu. '
          : 'Nhấn giữ poster, chọn “Lưu vào thư viện / Lưu vào Ảnh”. ';
        this.status.textContent = mobileCanShare
          ? 'Đã tạo poster, chọn “Lưu vào thư viện” hoặc nhấn giữ để lưu vào thư viện. '
          : 'Đã tạo poster, Nhấn giữ ảnh để lưu vào thư viện. ';
      } else {
        this.status.textContent = 'Poster đã sẵn sàng, hãy gửi cho bạn bè để họ quét mã. ';
      }
    } catch {
      this.status.textContent = 'Không tạo được poster, bạn vẫn có thể sao chép liên kết bên dưới. ';
    }
  }

  async manage() {
    const identity = treeShareIdentity();
    if (!identity) {
      this.status.textContent = 'Chưa có liên kết nào trên trình duyệt này. ';
      return;
    }
    this.status.textContent = 'Đang tải lịch sử chia sẻ…';
    this.closeButton.disabled = true;
    try {
      const result = await requestTreeShare({ action: 'list', ...identity });
      const list = element('div', '', 'tree-share-history');
      const actions = element('div', '', 'photo-modal-actions');
      const update = async (action, shareId) => {
        if (action === 'revoke' && !window.confirm('Thu hồi liên kết hoặc xóa bản nháp này? Mã QR cũ sẽ mất hiệu lực. ')) return;
        [...list.querySelectorAll('button'), ...actions.querySelectorAll('button')]
          .forEach((node) => { node.disabled = true; });
        this.closeButton.disabled = true;
        try {
          await requestTreeShare({ action, ...identity, shareId });
          await this.manage();
        } catch (error) {
          this.status.textContent = error.message;
          [...list.querySelectorAll('button'), ...actions.querySelectorAll('button')]
            .forEach((node) => { node.disabled = false; });
        } finally {
          this.closeButton.disabled = false;
        }
      };
      for (const share of result.shares) {
        const row = element('section', '', 'tree-share-history-row');
        const rowActions = element('div', '', 'photo-modal-actions');
        const published = share.kind === 'published';
        row.append(element('strong', share.greeting), element('p',
          (published ? 'Đã đăng' : 'Bản nháp') + ' · ' + share.photoCount + ' ảnh · ' +
          new Date(share.updatedAt).toLocaleString(), 'photo-modal-tip'));
        if (published) {
          rowActions.append(button('Xem poster', () => this.showLink(share.shareId, {
            greeting: share.greeting,
            themeId: share.themeId,
            photoCount: share.photoCount,
          })));
        }
        rowActions.append(button(published ? 'Thu hồi' : 'Xóa bản nháp',
          () => update('revoke', share.shareId)));
        row.append(rowActions);
        list.append(row);
      }
      if (result.cleanupPending) {
        actions.append(button('Thử dọn lại', () => update('retry-cleanup')));
      }
      this.content.replaceChildren(list, actions);
      this.status.textContent = result.shares.length ? '' : 'Chưa có liên kết nào trên trình duyệt này. ';
    } catch (error) {
      this.status.textContent = error.message;
    } finally {
      this.closeButton.disabled = false;
    }
  }
}
