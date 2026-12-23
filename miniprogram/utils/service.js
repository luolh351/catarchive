// 客户端服务层：统一封装数据读写。USE_CLOUD=false 时用本地模拟(支持真实写入演示)，true 时走云函数。
// 云函数文档见 docs/miniapp/cloud-design.md。
// 运行时读取云端开关：不能写成模块级常量快照——
// 模块加载时 getApp() 可能尚未就绪（返回 undefined），会把开关永久固化成 false，
// 导致 app.js 里 USE_CLOUD 已改为 true、前端却仍走本地模拟数据（看似“缓存了模拟模式”）。
function useCloud() {
  const a = (typeof getApp === 'function') ? getApp() : null;
  return !!(a && a.globalData && a.globalData.USE_CLOUD);
}

// ---------- mock 持久化：模拟数据写入本地 Storage，跨“重新编译/切换身份”保留 ----------
// 目的：本地验证流程需要重新编译切换身份，若只存内存，新增的猫/投稿会丢失，流程走不通
const STORE_CATS = 'mock_cats';
const STORE_SUBS = 'mock_cat_submissions';
const STORE_ADMINS = 'mock_admin_users';
const STORE_APPS = 'mock_admin_applications';
function loadStore(key, def) {
  try { const v = wx.getStorageSync(key); return Array.isArray(v) ? v : def; } catch (e) { return def; }
}
function saveStore(key, val) { try { wx.setStorageSync(key, val); } catch (e) {} }

// 本地演示素材：给 mock 猫轮询分配照片与叫声（包内文件，真机/模拟器可直接显示与播放）
const DEMO_PHOTOS = ['/assets/photos/cat1.jpg', '/assets/photos/cat2.jpg', '/assets/photos/cat3.jpg', '/assets/photos/cat4.jpg', '/assets/photos/cat5.jpg', '/assets/photos/cat6.jpg'];
// meow3.wav（232KB）超过微信体验评分「单资源≤200KB」的检查项，已删除；
// 演示叫声剩 3 个轮询，云端模式不使用这些包内素材
const DEMO_VOICE = ['/assets/sounds/meow1.wav', '/assets/sounds/meow2.wav', '/assets/sounds/meow4.mp3'];

// ---------- 本地模拟数据（结构与 cats 集合一致；每只猫带完整属性与近况） ----------
// 首次启动用默认数据并写入 Storage；之后从 Storage 读取，保证新增/编辑/投稿跨重编译不丢
function defaultCats() {
  const list = [
  { id: 'c1', name: '小橘', lifeStatus: '在校', isAdoptable: true, coatColor: '橘白', gender: '公', sterilizationStatus: '已绝育', sterilizedAt: '2024-05', personalityTags: ['亲人', '粘人'], usualLocations: ['食堂', '宿舍区'], healthNotes: '健康', likeCount: 128, viewCount: 3210, photos: [], voice: '', bg: 'linear-gradient(135deg,#FFB46B,#FF8A3D)', photoText: '橘', sub: '橘白 · 食堂附近',
    timeline: [ { t: '2026-10-22 · 食堂附近', c: '投喂正常，体型偏胖' }, { t: '2026-09-10 · 宿舍区', c: '换季掉毛，精神好' } ] },
  { id: 'c2', name: '煤球', lifeStatus: '在校', isAdoptable: false, coatColor: '黑白', gender: '母', sterilizationStatus: '已绝育', sterilizedAt: '2023-11', personalityTags: ['高冷', '怕生'], usualLocations: ['操场', '体育馆'], healthNotes: '健康', likeCount: 96, viewCount: 2450, photos: [], voice: '', bg: 'linear-gradient(135deg,#5B6470,#2F3640)', photoText: '煤', sub: '黑白 · 操场',
    timeline: [ { t: '2026-10-20 · 操场', c: '远处观望，未靠近' } ] },
  { id: 'c3', name: '牛奶', lifeStatus: '在校', isAdoptable: false, coatColor: '白', gender: '母', sterilizationStatus: '未绝育', sterilizedAt: '', personalityTags: ['温顺'], usualLocations: ['图书馆', '教学楼'], healthNotes: '偏瘦，建议驱虫', likeCount: 73, viewCount: 1802, photos: [], voice: '', bg: 'linear-gradient(135deg,#E6ECF3,#C3CCD8)', photoText: '牛', sub: '白 · 图书馆',
    timeline: [ { t: '2026-10-18 · 图书馆', c: '安静卧着，未进食' } ] },
  { id: 'c4', name: '大白', lifeStatus: '在校', isAdoptable: false, coatColor: '白', gender: '公', sterilizationStatus: '已绝育', sterilizedAt: '2024-03', personalityTags: ['慵懒'], usualLocations: ['宿舍区'], healthNotes: '健康', likeCount: 41, viewCount: 902, photos: [], voice: '', bg: 'linear-gradient(135deg,#CDD7E3,#9AA9BB)', photoText: '白', sub: '白灰 · 宿舍区',
    timeline: [ { t: '2026-10-15 · 宿舍区', c: '被同学投喂罐头' } ] },
  { id: 'c5', name: '小花', lifeStatus: '毕业', isAdoptable: false, coatColor: '橘白', gender: '母', sterilizationStatus: '已绝育', sterilizedAt: '2023-06', personalityTags: ['亲人'], usualLocations: ['宿舍区'], healthNotes: '已领养', likeCount: 88, viewCount: 1497, photos: [], voice: '', bg: 'linear-gradient(135deg,#FFB46B,#FF8A3D)', photoText: '花', sub: '已领养 · 原宿舍区',
    timeline: [ { t: '2026-06-30', c: '正式被领养，离开校园' } ] },
  { id: 'c6', name: '阿灰', lifeStatus: '毕业', isAdoptable: false, coatColor: '其他', gender: '公', sterilizationStatus: '已绝育', sterilizedAt: '2023-04', personalityTags: ['独立'], usualLocations: ['食堂'], healthNotes: '已领养', likeCount: 35, viewCount: 689, photos: [], voice: '', bg: 'linear-gradient(135deg,#9AA9BB,#5B6470)', photoText: '灰', sub: '已领养 · 原食堂',
    timeline: [ { t: '2026-05-20', c: '被食堂阿姨领养' } ] },
  { id: 'c7', name: '雪球', lifeStatus: '休学', isAdoptable: false, coatColor: '白', gender: '未知', sterilizationStatus: '未知', sterilizedAt: '', personalityTags: [], usualLocations: ['不明'], healthNotes: '3 个月无可靠记录', likeCount: 12, viewCount: 305, photos: [], voice: '', bg: 'linear-gradient(135deg,#CDD7E3,#9AA9BB)', photoText: '雪', sub: '不知所踪 · 3个月无记录',
    timeline: [ { t: '2026-07-01', c: '最后一次出现在宿舍区' } ] },
  { id: 'c8', name: '老橘', lifeStatus: '喵星', isAdoptable: false, coatColor: '橘白', gender: '公', sterilizationStatus: '已绝育', sterilizedAt: '2018-01', personalityTags: ['校园元老'], usualLocations: ['全校'], healthNotes: '享年约9岁', likeCount: 210, viewCount: 5623, deathReason: '年老衰竭，安详离世', photos: [], voice: '', bg: 'linear-gradient(135deg,#B8C0CC,#8C96A3)', photoText: '老', sub: '已回喵星 · 享年约9岁',
    timeline: [ { t: '2025-12-01', c: '安详离世，感谢陪伴' } ] }
  ];
  // 给 mock 猫轮询分配照片与叫声
  list.forEach((c, i) => {
    c.photos = [DEMO_PHOTOS[i % DEMO_PHOTOS.length]];
    c.voice = DEMO_VOICE[i % DEMO_VOICE.length];
  });
  // 演示“无叫声”的展示效果：煤球(c2)不分配音频（照片保留，复用现有图）
  list[1].voice = '';
  return list;
}

let MOCK_CATS = loadStore(STORE_CATS, null) || defaultCats();

// ---------- 管理员名单默认数据 ----------
const DEFAULT_ADMINS = [
  { openid: 'o_super', realName: '我（超级管理员）', role: 'superadmin', major: '计算机', className: '计科1班', dorm: '3栋', note: '本地演示' },
  { openid: 'o_editor', realName: '李四', role: 'editor', major: '生科', className: '生科2班', dorm: '5栋', note: '' }
];

let MOCK_ADMINS = loadStore(STORE_ADMINS, DEFAULT_ADMINS);

// 游客投稿（待审核，不直发公开页，持久化）
let MOCK_SUBS = loadStore(STORE_SUBS, []);
// 本地“当前登录”的 openid —— 身份只由这一行决定，无需其它开关：
//   'o_super'   → 超级管理员（默认，可进管理台、管理其他管理员）
//   'o_editor'  → 普通管理员（李四）
//   'o_visitor' → 游客；一旦其申请被审批通过，会自动进入名单，再以此身份登录即为普通管理员
//   想体验“全新游客”申请流程：改成一个不在名单里的值（如 'o_new'），或清空 Storage 后重编译
let MOCK_ME_OPENID = 'o_super';
// 管理员申请（待认领，持久化）
let MOCK_APPS = loadStore(STORE_APPS, []);

function call(name, data) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({ name, data }).then(res => resolve(res.result)).catch(err => {
      console.warn('[cloud] 调用失败:', name, err); // 便于在控制台定位是未部署还是参数问题
      reject(err);
    });
  });
}
function mockOk(extra) { return Promise.resolve(Object.assign({ ok: true, mock: true }, extra || {})); }
function toArr(v) {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) return v;
  return String(v).split(/[,，、]/).map(s => s.trim()).filter(Boolean);
}
function pickBg(coat) {
  const m = { '橘白': 'linear-gradient(135deg,#FFB46B,#FF8A3D)', '黑白': 'linear-gradient(135deg,#5B6470,#2F3640)', '白': 'linear-gradient(135deg,#E6ECF3,#C3CCD8)', '狸花': 'linear-gradient(135deg,#B08968,#6F4E37)', '其他': 'linear-gradient(135deg,#9AA9BB,#5B6470)', '未知': 'linear-gradient(135deg,#9AA9BB,#5B6470)' };
  return m[coat] || m['未知'];
}

// 列表卡片派生字段（mock 与 cloud 共用）：保证 _id→id、封面/简介字段齐全
function cardOf(c) {
  return {
    id: c._id || c.id,
    name: c.name,
    isAdoptable: !!c.isAdoptable,
    lifeStatus: c.lifeStatus,
    photo: c.cover || (c.photos && c.photos[0]) || '',   // 独立封面优先，未设置回退第一张
    bg: c.bg || pickBg(c.coatColor),
    photoText: c.photoText || (c.name ? c.name[0] : '猫'),
    // 搜索用：昵称（全部）、常出没（全部区域，而非仅第一个）
    aliasesText: Array.isArray(c.aliases) ? c.aliases.join('、') : (c.aliases || ''),
    locationsText: Array.isArray(c.usualLocations) ? c.usualLocations.join('、') : (c.usualLocations || ''),
    healthNotes: c.healthNotes || '',
    likeCount: c.likeCount || 0,     // 点赞榜
    viewCount: c.viewCount || 0,     // 人气榜（详情打开次数）
    sub: c.sub || [ (c.coatColor || ''), (Array.isArray(c.usualLocations) ? c.usualLocations[0] : (c.usualLocations || '')) ].filter(Boolean).join(' · ') || '校园流浪猫'
  };
}
// 详情属性派生（顺序：昵称、毛色、性别、性格、状况、绝育情况、绝育时间；常出没补在最后）
function attrsOf(c) {
  const aliases = Array.isArray(c.aliases) ? c.aliases.filter(Boolean).join('、') : '';
  return [
    { k: '昵称', v: aliases || '—' },
    { k: '毛色', v: c.coatColor || '未知' },
    { k: '性别', v: c.gender || '未知' },
    { k: '性格', v: (Array.isArray(c.personalityTags) ? c.personalityTags.join('、') : (c.personalityTags || '')) || '—' },
    { k: '状况', v: c.healthNotes || '—' },
    // 离世原因：仅「喵星」显示
    ...(c.lifeStatus === '喵星' ? [{ k: '离世原因', v: c.deathReason || '—' }] : []),
    { k: '绝育情况', v: c.sterilizationStatus || '未知' },
    { k: '绝育时间', v: c.sterilizedAt || '—' },
    { k: '常出没', v: (Array.isArray(c.usualLocations) ? c.usualLocations.join('、') : (c.usualLocations || '')) || '—' }
  ];
}
// 「更多」栏目：一段自由文本（父母、子女、独特特点等由填写者自己组织），
// 空白时返回空串，详情页不显示该区块
function moreOf(c) {
  return String(c.more || '').trim();
}
// 时间线派生（container 含 timeline 数组）
function timelineOf(container) {
  const tl = (container && container.timeline) || [];
  return tl.map(u => ({
    t: u.t || (u.createdAt ? String(u.createdAt).slice(0, 10) : ''),
    c: u.c || u.content || '',
    photos: u.photos || []      // 近况配图（管理员补充近况时可带图）
  }));
}

// ---------- 公开：列表 ----------
function getCats(status) {
  if (!useCloud()) {
    let list = MOCK_CATS.filter(c => c.published !== false);
    if (status) list = list.filter(c => c.lifeStatus === status);
    return Promise.resolve(list.map(cardOf));
  }
  return call('catList', { status: status || '' }).then(r => {
    const list = (r && r.list) || [];
    return list.map(cardOf);
  });
}

// ---------- 公开：详情（统一返回 { cat, attrs, timeline }；归档/不存在返回 cat:null） ----------
function getCat(id) {
  if (!useCloud()) {
    const c = MOCK_CATS.find(x => x.id === id);
    if (!c || c.published === false) return Promise.resolve({ cat: null, attrs: [], timeline: [] });
    c.viewCount = (c.viewCount || 0) + 1;   // 人气榜热度：每次打开详情 +1
    saveStore(STORE_CATS, MOCK_CATS);
    const cat = {
      id: c.id, name: c.name, isAdoptable: !!c.isAdoptable, statusText: c.lifeStatus,
      photos: c.photos || [], voice: c.voice || '', lifeStatus: c.lifeStatus,
      coatColor: c.coatColor, gender: c.gender, sterilizationStatus: c.sterilizationStatus,
      sterilizedAt: c.sterilizedAt, personalityTags: c.personalityTags || [], usualLocations: c.usualLocations || [],
      healthNotes: c.healthNotes || '', aliases: c.aliases || [],
      deathReason: c.deathReason || '',   // 离世原因（仅喵星展示）
      latestPhotos: c.latestPhotos || [], cover: c.cover || '', coverCard: c.coverCard || ''
    };
    return Promise.resolve({ cat, attrs: attrsOf(c), more: moreOf(c), timeline: timelineOf(c) });
  }
  return call('catDetail', { id }).then(res => {
    if (!res || !res.cat) return { cat: null, attrs: [], timeline: [] };
    const c = res.cat;
    const cat = {
      id: c._id, name: c.name, isAdoptable: !!c.isAdoptable, statusText: c.lifeStatus,
      photos: c.photos || [], voice: c.voice || '', lifeStatus: c.lifeStatus,
      coatColor: c.coatColor, gender: c.gender, sterilizationStatus: c.sterilizationStatus,
      sterilizedAt: c.sterilizedAt, personalityTags: c.personalityTags || [], usualLocations: c.usualLocations || [],
      healthNotes: c.healthNotes || '', aliases: c.aliases || [],
      deathReason: c.deathReason || '',   // 离世原因（仅喵星展示）
      latestPhotos: c.latestPhotos || [], cover: c.cover || '', coverCard: c.coverCard || ''
    };
    return { cat, attrs: attrsOf(c), more: moreOf(c), timeline: timelineOf(res) };
  });
}

// ---------- 公开：校验管理员身份 ----------
function checkAdmin() {
  if (!useCloud()) {
    const me = MOCK_ADMINS.find(a => a.openid === MOCK_ME_OPENID);
    if (!me) return Promise.resolve({ isAdmin: false });
    return Promise.resolve({ isAdmin: true, role: me.role, profile: { realName: me.realName, note: me.note || '' } });
  }
  return call('checkAdmin', {});
}

// ---------- 云端媒体上传：把本地临时文件转成云存储 fileID ----------
// 原因：表单选到的是本地临时路径，直接写库会在会话结束后失效；必须先上传到云存储
// 判断是否已是可长期使用的网络地址。
// 注意：开发者工具选图/选文件返回的是 http://tmp/xxx（本地临时文件协议），
// 真机是 wxfile://tmp_xxx；两者都不是远程地址，必须走上传，否则写库后会失效。
function isRemotePath(p) {
  if (!p) return false;
  if (p.indexOf('cloud://') === 0) return true;
  if (/^https?:\/\/tmp\//i.test(p)) return false; // 开发者工具临时文件
  if (p.indexOf('wxfile://') === 0) return false; // 真机临时文件
  return /^https?:\/\//.test(p);
}
function uploadOne(p, fallbackExt) {
  if (!p || isRemotePath(p)) return Promise.resolve(p || '');
  // 开发者工具的临时路径可能完全没有扩展名（http://tmp/BH3rucy...），
  // 用最后一个点后缀兜底，否则会把整段 URL 当扩展名拼进 cloudPath 导致上传失败
  const m = String(p).split('?')[0].match(/\.([a-z0-9]{1,5})$/i);
  const ext = (m ? m[1] : (fallbackExt || 'jpg')).toLowerCase();
  const cloudPath = 'cats/' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.' + ext;
  // 上传失败必须让整次提交失败：否则会把 wxfile:// 临时路径写进数据库，跨设备/次日即失效且无感知
  return wx.cloud.uploadFile({ cloudPath, filePath: p }).then(r => r.fileID).catch(err => {
    console.warn('[cloud] 媒体上传失败:', p, err);
    const e = new Error('MEDIA_UPLOAD_FAILED');
    e.detail = err;
    return Promise.reject(e);
  });
}
function uploadList(list) { return Promise.all((list || []).map(p => uploadOne(p, 'jpg'))); }
// 提交前统一处理媒体；非云端或云能力不可用时原样返回
function prepareMedia(data) {
  const d = Object.assign({}, data || {});
  if (!useCloud() || !wx.cloud || !wx.cloud.uploadFile) return Promise.resolve(d);
  // latestPhotos（近况配图）同样要上传，否则会把本地临时路径写库；cover（裁剪封面）同。
  // 仅对请求中实际携带的媒体字段回写结果——未携带的字段不能置空，否则编辑请求会误清档案数据
  return Promise.all([ uploadList(d.photos), uploadOne(d.voice, 'mp3'), uploadList(d.latestPhotos), uploadOne(d.cover, 'jpg'), uploadOne(d.coverCard, 'jpg') ]).then(r => {
    if (d.photos !== undefined) d.photos = r[0] || [];
    if (d.voice !== undefined) d.voice = r[1] || '';
    if (d.latestPhotos !== undefined) d.latestPhotos = r[2] || [];
    if (d.cover !== undefined) d.cover = r[3] || '';
    if (d.coverCard !== undefined) d.coverCard = r[4] || '';
    return d;
  });
}

// ---------- 管理员：增改归档（mock 真写入，cloud 走云函数） ----------
function catManage(action, payload) {
  if (!useCloud()) {
    if (action === 'create') {
      const d = payload.data || {};
      const id = 'c' + Date.now();
      const life = d.lifeStatus || '在校'; // 业务规则：不在“在校”状态不允许标记待领养
      const cat = {
        id, name: d.name, lifeStatus: life, isAdoptable: !!d.isAdoptable && life === '在校',
        coatColor: d.coatColor || '未知', gender: d.gender || '未知', sterilizationStatus: d.sterilizationStatus || '未知',
        sterilizedAt: d.sterilizedAt || '', personalityTags: toArr(d.personalityTags) || [], usualLocations: toArr(d.usualLocations) || [],
        aliases: toArr(d.aliases) || [], healthNotes: d.healthNotes || '',
        deathReason: life === '喵星' ? (d.deathReason || '').trim() : '',   // 离世原因：仅喵星保留
        photos: d.photos || [], voice: d.voice || '', latestPhotos: d.latestPhotos || [], published: true,
        cover: (d.photos && d.photos[0]) || '', coverCard: (d.photos && d.photos[0]) || '',
        more: d.more || '',
        bg: pickBg(d.coatColor), photoText: (d.name || '猫')[0] || '猫',
        sub: [ (d.coatColor || ''), (toArr(d.usualLocations)[0] || '') ].filter(Boolean).join(' · '),
        timeline: []
      };
      MOCK_CATS.push(cat);
      saveStore(STORE_CATS, MOCK_CATS);
      return mockOk({ id });
    }
    if (action === 'update') {
      const cat = MOCK_CATS.find(x => x.id === payload.id);
      if (!cat) return Promise.resolve({ ok: false, msg: '未找到该猫咪' });
      const d = payload.data || {};
      if (d.name !== undefined) cat.name = d.name;
      if (d.coatColor !== undefined) cat.coatColor = d.coatColor;
      if (d.gender !== undefined) cat.gender = d.gender;
      if (d.sterilizationStatus !== undefined) cat.sterilizationStatus = d.sterilizationStatus;
      if (d.sterilizedAt !== undefined) cat.sterilizedAt = d.sterilizedAt;
      if (d.personalityTags !== undefined) cat.personalityTags = toArr(d.personalityTags) || [];
      if (d.usualLocations !== undefined) cat.usualLocations = toArr(d.usualLocations) || [];
      if (d.aliases !== undefined) cat.aliases = toArr(d.aliases) || [];
      if (d.healthNotes !== undefined) cat.healthNotes = d.healthNotes;
      if (d.latestNote !== undefined) cat.latestNote = d.latestNote;   // 兼容旧客户端（字段已废弃）
      if (d.latestPhotos !== undefined) cat.latestPhotos = d.latestPhotos || [];
      if (d.more !== undefined) cat.more = d.more;
      // 业务规则：去向一旦不是“在校”，自动取消待领养（与云端 update 一致）
      const nextLife = d.lifeStatus !== undefined ? d.lifeStatus : cat.lifeStatus;
      if (d.lifeStatus !== undefined) cat.lifeStatus = d.lifeStatus;
      if (d.isAdoptable !== undefined) cat.isAdoptable = !!d.isAdoptable && nextLife === '在校';
      else if (nextLife !== '在校') cat.isAdoptable = false;
      // 离世原因：仅「喵星」保留（没传则保留原值）；切到其他状态清空（与云端 update 一致）
      if (nextLife !== '喵星') cat.deathReason = '';
      else if (d.deathReason !== undefined) cat.deathReason = (d.deathReason || '').trim();
      if (d.photos !== undefined) cat.photos = d.photos;
      if (d.voice !== undefined) cat.voice = d.voice;
      cat.bg = pickBg(cat.coatColor); cat.photoText = (cat.name || '猫')[0];
      cat.sub = [ (cat.coatColor || ''), (cat.usualLocations[0] || '') ].filter(Boolean).join(' · ');
      // 近况摘要只更新字段，不在此追加时间线（追加时间线由 addUpdate 负责，与云端行为一致）
      saveStore(STORE_CATS, MOCK_CATS);
      return mockOk();
    }
    if (action === 'archive') {
      const cat = MOCK_CATS.find(x => x.id === payload.id);
      if (cat) { cat.published = false; saveStore(STORE_CATS, MOCK_CATS); }
      return mockOk();
    }
    return Promise.resolve({ ok: false, msg: '未知 action' });
  }
  // 云端：先把照片/音频/封面/叫声上传到云存储拿到 fileID，再写入数据库。
  // 注意封面(cover/coverCard)来自裁剪页的本地临时路径，与 photos/voice 不总是同时出现
  // （如新增档案只传了封面没传照片），任一媒体字段出现都要走上传流程
  const d0 = (payload && payload.data) || {};
  const MEDIA_KEYS = ['photos', 'voice', 'latestPhotos', 'cover', 'coverCard'];
  if (MEDIA_KEYS.some(k => d0[k] !== undefined)) {
    return prepareMedia(d0).then(d => call('catManage', Object.assign({ action }, payload, { data: d })));
  }
  return call('catManage', Object.assign({ action }, payload));
}

// ---------- 公开：随机认识一只猫（洗牌袋规则） ----------
// 不放回抽样：随机队列存本地，每次进入首页抽出一只并移出队列；
// 队列抽空后重新洗全部猫放回——每只猫概率相同、一轮内不重复。
// 猫咪被归档/删除后自动从队列剔除；新投稿的猫会在下次重洗时入袋。
function drawRandomCat(list) {
  if (!list || !list.length) return null;
  const ids = list.map(c => c.id);
  let bag = [];
  try { bag = wx.getStorageSync('cat_bag') || []; } catch (e) { bag = []; }
  if (!Array.isArray(bag)) bag = [];
  bag = bag.filter(id => ids.indexOf(id) >= 0);   // 清洗已不存在的猫
  if (!bag.length) {
    bag = ids.slice();
    for (let i = bag.length - 1; i > 0; i--) {    // Fisher-Yates 洗牌
      const j = Math.floor(Math.random() * (i + 1));
      const t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
  }
  const picked = bag.shift();
  try { wx.setStorageSync('cat_bag', bag); } catch (e) {}
  return list.find(c => c.id === picked) || null;
}

// ---------- 公开：点赞（每人每天 3 次）+ 人气榜 ----------
function likeTodayStr() {
  const d = new Date(Date.now() + 8 * 3600000);
  const p = n => (n < 10 ? '0' + n : '' + n);
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
}
function likeToday() {
  try {
    const rec = wx.getStorageSync('mock_like_daily');
    const d = likeTodayStr();
    return (rec && rec.date === d && typeof rec.n === 'number') ? rec.n : 0;
  } catch (e) { return 0; }
}
function likeCatMock(catId) {
  const c = MOCK_CATS.find(x => x.id === catId);
  if (!c) return Promise.resolve({ ok: false, msg: '猫咪不存在' });
  const used = likeToday();
  if (used >= 3) return Promise.resolve({ ok: false, msg: '今天的 3 次点赞已经用完啦，明天再来' });
  c.likeCount = (c.likeCount || 0) + 1;
  saveStore(STORE_CATS, MOCK_CATS);
  saveStore('mock_like_daily', { date: likeTodayStr(), n: used + 1 });
  return Promise.resolve({ ok: true, likeCount: c.likeCount, left: 2 - used });
}
function likeStatusMock(catId) {
  const used = likeToday();
  const c = MOCK_CATS.find(x => x.id === catId);
  return Promise.resolve({ ok: true, used, left: Math.max(0, 3 - used), likeCount: (c && c.likeCount) || 0 });
}
function likeRankMock() {
  const list = MOCK_CATS.slice()
    .sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0))
    .map(c => ({ id: c.id, name: c.name, photo: (c.photos || [])[0] || '', likeCount: c.likeCount || 0 }));
  return Promise.resolve({ ok: true, list });
}
// 云端：catLike 云函数（like/status/rank 三个 action）
function likeCat(catId) {
  return useCloud() ? call('catLike', { action: 'like', catId }) : likeCatMock(catId);
}
function likeStatus(catId) {
  return useCloud() ? call('catLike', { action: 'status', catId }) : likeStatusMock(catId);
}
function likeRank() {
  return useCloud() ? call('catLike', { action: 'rank' }) : likeRankMock();
}

// ---------- 管理员：新增近况 ----------
// occurred：可选 'YYYY-MM-DD'，管理员补记过去发生的事；不传=现在（旧行为）
function addUpdate(catId, content, photos, occurred) {
  if (!useCloud()) {
    const cat = MOCK_CATS.find(x => x.id === catId);
    if (cat) {
      const tl = cat.timeline = cat.timeline || [];
      const createdAt = occurred ? new Date(occurred + 'T00:00:00+08:00').getTime() : Date.now();
      // mock 时间线按 新→旧 排列（unshift 在头部）
      tl.unshift({ t: occurred || '刚刚', c: content, photos: photos || [], createdAt });
      saveStore(STORE_CATS, MOCK_CATS);
    }
    return mockOk();
  }
  // 云端：近况配图先上传云存储，再连同正文写入（occurred 透传给 updateCreate）
  return prepareMedia({ photos: photos || [] })
    .then(m => call('updateCreate', { catId, content, photos: (m && m.photos) || [], occurredAt: occurred || '' }));
}

// ---------- 公开：游客报近况（先审后显） ----------
// 游客在详情页提交近况 → 存入待审核（update_submissions），管理员通过后才写入时间线
const STORE_NOTE_SUBS = 'mock_update_submissions';
function submitUpdate(catId, content, photos, occurred) {
  if (!useCloud()) {
    const list = loadStore(STORE_NOTE_SUBS, []);
    list.push({
      id: 'ns' + Date.now(), catId,
      catName: (MOCK_CATS.find(c => c.id === catId) || {}).name || '',
      content, photos: photos || [], occurredAt: occurred || '',
      status: 'pending', createdAt: Date.now(), submitterOpenid: MOCK_ME_OPENID
    });
    saveStore(STORE_NOTE_SUBS, list);
    return mockOk();
  }
  // 配图先上传云存储（保证管理员审核时可直接预览），再交云函数校验入库
  return prepareMedia({ photos: photos || [] })
    .then(m => call('updateSubmit', { catId, content, photos: (m && m.photos) || [], occurredAt: occurred || '' }));
}
// 管理台：待审近况投稿列表
function listNoteSubmissions() {
  if (!useCloud()) {
    return Promise.resolve(loadStore(STORE_NOTE_SUBS, []).filter(s => s.status === 'pending'));
  }
  return call('updateSubmitManage', { action: 'list' }).then(r => {
    if (!r || r.ok === false) throw new Error((r && r.msg) || '近况投稿加载失败');
    return r.list || [];
  });
}
// 管理台：通过（写入该猫时间线，行为与管理员新增近况一致）或拒绝
function handleNoteSubmission(action, id, content) {
  if (!useCloud()) {
    const list = loadStore(STORE_NOTE_SUBS, []);
    const i = list.findIndex(s => s.id === id && s.status === 'pending');
    if (i < 0) return Promise.resolve({ ok: false, msg: '未找到该投稿' });
    if (action === 'approve') {
      const s = list[i];
      const reviewed = content === undefined ? (s.content || '') : content;
      if (typeof reviewed !== 'string') return Promise.resolve({ ok: false, msg: '正文格式错误' });
      const edited = reviewed.trim();
      if (!edited || edited.length > 500) return Promise.resolve({ ok: false, msg: '正文不能为空，且最多500字' });
      const cat = MOCK_CATS.find(c => c.id === s.catId);
      if (!cat) return Promise.resolve({ ok: false, msg: '猫咪不存在或已归档' });
      const createdAt = s.occurredAt ? new Date(s.occurredAt + 'T00:00:00+08:00').getTime() : Date.now();
      const tl = cat.timeline = cat.timeline || [];
      tl.unshift({ t: s.occurredAt || '刚刚', c: edited, photos: s.photos || [], createdAt });
      saveStore(STORE_CATS, MOCK_CATS);
    }
    list[i].status = action === 'approve' ? 'approved' : 'rejected';
    saveStore(STORE_NOTE_SUBS, list);
    return mockOk();
  }
  return call('updateSubmitManage', { action, id, content });
}

// ---------- 管理员：名单（mock） ----------
function listAdmins() {
  if (!useCloud()) return Promise.resolve({ ok: true, list: MOCK_ADMINS.map(a => ({ openid: a.openid, role: a.role, realName: a.realName, major: a.major, className: a.className, dorm: a.dorm, note: a.note || '' })) });
  return call('adminList', {});
}

// ---------- 管理员：增删/转让（mock） ----------
function adminManage(action, payload) {
  if (!useCloud()) {
    if (action === 'add') {
      if (MOCK_ADMINS.find(a => a.openid === payload.openid)) return Promise.resolve({ ok: false, msg: '已是管理员' });
      MOCK_ADMINS.push({ openid: payload.openid, realName: payload.realName || '新管理员', role: 'editor', major: payload.major || '', className: payload.className || '', dorm: payload.dorm || '', note: '' });
      saveStore(STORE_ADMINS, MOCK_ADMINS);
      return mockOk();
    }
    if (action === 'remove') {
      MOCK_ADMINS = MOCK_ADMINS.filter(a => a.openid !== payload.openid);
      saveStore(STORE_ADMINS, MOCK_ADMINS);
      return mockOk();
    }
    if (action === 'transfer') {
      const t = MOCK_ADMINS.find(a => a.openid === payload.openid);
      if (t && t.role === 'editor') {
        t.role = 'superadmin';
        const me = MOCK_ADMINS.find(a => a.role === 'superadmin' && a !== t);
        if (me) me.role = 'editor';
        saveStore(STORE_ADMINS, MOCK_ADMINS);
      }
      return mockOk();
    }
    return Promise.resolve({ ok: false, msg: '未知 action' });
  }
  return call('adminManage', Object.assign({ action }, payload));
}

// ---------- 首次：初始化超级管理员（mock 直接成功） ----------
function initAdmin(profile) {
  if (!useCloud()) {
    // 与云端一致：只有尚未存在 superadmin 时才允许初始化（否则拒绝，防重复/防篡权）
    if (MOCK_ADMINS.some(a => a.role === 'superadmin')) {
      return Promise.resolve({ ok: false, msg: '已初始化，禁止重复初始化' });
    }
    // 本地：把“当前登录”身份置为首位超级管理员
    if (!MOCK_ADMINS.find(a => a.openid === MOCK_ME_OPENID)) {
      MOCK_ADMINS.push({
        openid: MOCK_ME_OPENID, realName: (profile && profile.realName) || '我（本地管理员）',
        role: 'superadmin', major: (profile && profile.major) || '', className: (profile && profile.className) || '',
        dorm: (profile && profile.dorm) || '', note: '本地演示'
      });
      saveStore(STORE_ADMINS, MOCK_ADMINS);
    }
    return mockOk();
  }
  return call('initAdmin', profile);
}

// ---------- 公开：游客投稿（进入待审核，不直发公开页） ----------
function submitCat(data) {
  if (!useCloud()) {
    const id = 's' + Date.now();
    MOCK_SUBS.push(Object.assign({ id, status: 'pending', createdAt: Date.now() }, data));
    saveStore(STORE_SUBS, MOCK_SUBS);
    return mockOk({ id });
  }
  // 投稿的照片/音频同样先上传云存储，保证管理员审核时能正常预览与播放
  return prepareMedia(data).then(d => call('catSubmit', { data: d }));
}
function listSubmissions() {
  if (!useCloud()) {
    // 返回完整字段，便于管理台“查看”直接展示详情（无需再请求）
    const list = MOCK_SUBS.filter(s => s.status === 'pending').map(s => ({
      id: s.id, name: s.name, aliases: s.aliases || [], coatColor: s.coatColor, gender: s.gender,
      sterilizationStatus: s.sterilizationStatus, sterilizedAt: s.sterilizedAt || '', usualLocations: s.usualLocations || [],
      healthNotes: s.healthNotes || '', latestNote: s.latestNote || '', lifeStatus: s.lifeStatus,
      deathReason: s.deathReason || '',
      personalityTags: s.personalityTags || [],
      isAdoptable: !!s.isAdoptable, photos: s.photos || [], voice: s.voice || '',
      latestPhotos: s.latestPhotos || [],
      more: s.more || '',
      submitterOpenid: s.submitterOpenid || '', createdAt: s.createdAt
    }));
    return Promise.resolve(list);
  }
  return call('submissionManage', { action: 'list' }).then(r => {
    if (!r || r.ok === false) throw new Error((r && r.msg) || '投稿加载失败');
    return r.list || [];
  });
}
// 一键通过：opts.mode='merge' 并入已有档案（targetId + overrides 逐字段 use/keep），缺省新建
function approveSubmission(id, opts) {
  const o = opts || {};
  if (!useCloud()) {
    const i = MOCK_SUBS.findIndex(s => s.id === id && s.status === 'pending');
    if (i < 0) return Promise.resolve({ ok: false, msg: '未找到投稿' });
    const d = MOCK_SUBS[i];
    // mock 合并：与云端 approve(merge) 行为一致，便于本地预览冲突流程
    if (o.mode === 'merge') {
      const cat = MOCK_CATS.find(c => c.id === o.targetId);
      if (!cat) return Promise.resolve({ ok: false, msg: '目标猫咪不存在' });
      const ov = o.overrides || {};
      const useSub = k => ov[k] !== 'keep';
      const mergeArr = (a, b, cap) => {
        const out = [];
        [].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []).forEach(x => { if (x && out.indexOf(x) < 0 && out.length < cap) out.push(x); });
        return out;
      };
      ['coatColor', 'gender', 'sterilizationStatus', 'sterilizedAt', 'healthNotes', 'lifeStatus'].forEach(k => {
        if (d[k] !== undefined && d[k] !== '' && useSub(k)) cat[k] = d[k];
      });
      if (useSub('isAdoptable')) cat.isAdoptable = !!d.isAdoptable && cat.lifeStatus === '在校';
      cat.photos = mergeArr(cat.photos, d.photos || [], 9);
      if (!cat.voice && d.voice) cat.voice = d.voice;
      cat.aliases = mergeArr(cat.aliases, toArr(d.aliases) || [], 20);
      cat.personalityTags = mergeArr(cat.personalityTags, toArr(d.personalityTags) || [], 20);
      cat.usualLocations = mergeArr(cat.usualLocations, toArr(d.usualLocations) || [], 20);
      // 与云端一致：投稿的最近情况/配图写入时间线（不再更新摘要）
      if (d.latestNote || (d.latestPhotos || []).length) {
        cat.timeline = (cat.timeline || []).concat([{ t: '投稿审核通过', c: d.latestNote || '投稿补充资料', photos: d.latestPhotos || [] }]);
      }
      cat.sub = [cat.coatColor, (toArr(cat.usualLocations)[0] || '')].filter(Boolean).join(' · ');
      MOCK_SUBS.splice(i, 1);
      saveStore(STORE_CATS, MOCK_CATS);
      saveStore(STORE_SUBS, MOCK_SUBS);
      return mockOk();
    }
    const cat = {
      id: 'c' + Date.now(), name: d.name, lifeStatus: d.lifeStatus || '在校', isAdoptable: !!d.isAdoptable && (d.lifeStatus || '在校') === '在校',
      coatColor: d.coatColor || '未知', gender: d.gender || '未知', sterilizationStatus: d.sterilizationStatus || '未知',
      sterilizedAt: d.sterilizedAt || '', personalityTags: toArr(d.personalityTags) || [], usualLocations: toArr(d.usualLocations) || [],
      aliases: toArr(d.aliases) || [], healthNotes: d.healthNotes || '',
      deathReason: (d.lifeStatus || '在校') === '喵星' ? (d.deathReason || '').trim() : '',
      photos: d.photos || [], voice: d.voice || '', latestPhotos: d.latestPhotos || [], published: true,
      cover: (d.photos && d.photos[0]) || '', coverCard: (d.photos && d.photos[0]) || '',
      more: d.more || '',
      bg: pickBg(d.coatColor), photoText: (d.name || '猫')[0] || '猫',
      sub: [ (d.coatColor || ''), (toArr(d.usualLocations)[0] || '') ].filter(Boolean).join(' · '),
      timeline: d.latestNote ? [ { t: '投稿审核通过', c: d.latestNote } ] : []
    };
    // 采纳投稿：写入公开档案（待领养按“在校”规则），移除待审记录
    MOCK_CATS.push(cat);
    MOCK_SUBS.splice(i, 1);
    saveStore(STORE_CATS, MOCK_CATS);
    saveStore(STORE_SUBS, MOCK_SUBS);
    return mockOk();
  }
  return call('submissionManage', { action: 'approve', id, mode: o.mode || 'new', targetId: o.targetId || '', overrides: o.overrides || {} });
}
// 一键通过前的同名检测：返回同名已发布档案候选（含相似度标记）
function checkSubConflict(id) {
  if (!useCloud()) {
    const s = MOCK_SUBS.find(x => x.id === id);
    if (!s) return Promise.resolve({ ok: false, msg: '未找到投稿' });
    const candidates = MOCK_CATS.filter(c => c.published !== false && c.name === s.name).map(c => ({
      id: c.id, name: c.name, coatColor: c.coatColor, gender: c.gender,
      sterilizationStatus: c.sterilizationStatus || '未知', sterilizedAt: c.sterilizedAt || '',
      healthNotes: c.healthNotes || '', lifeStatus: c.lifeStatus || '在校', isAdoptable: !!c.isAdoptable,
      usualLocations: toArr(c.usualLocations) || [], personalityTags: toArr(c.personalityTags) || [],
      aliases: toArr(c.aliases) || [], photos: (c.photos || []).slice(0, 2), voice: c.voice || '',
      more: c.more || '', similar: true
    }));
    return Promise.resolve({ ok: true, candidates });
  }
  return call('submissionManage', { action: 'checkConflict', id });
}
function rejectSubmission(id) {
  if (!useCloud()) {
    const i = MOCK_SUBS.findIndex(s => s.id === id && s.status === 'pending');
    if (i >= 0) { MOCK_SUBS.splice(i, 1); saveStore(STORE_SUBS, MOCK_SUBS); }
    return mockOk();
  }
  return call('submissionManage', { action: 'reject', id });
}

// ---------- 管理端：近况时间线（列表 / 编辑 / 删除） ----------
// 云端数据在 cat_updates 集合；mock 数据在猫的 timeline 数组（条目 {t, c, photos}，旧→新排列）
function listUpdates(catId) {
  if (!useCloud()) {
    const c = MOCK_CATS.find(x => x.id === catId);
    const tl = (c && c.timeline) || [];
    // mock timeline 本身按 新→旧 排列，直接映射（与云端 orderBy createdAt desc 一致）
    const list = tl.map((u, i) => ({
      id: 'u' + i, t: u.t || '', content: u.c || u.content || '', photos: u.photos || [], createdAt: u.createdAt || (Date.now() - i * 86400000)
    }));
    return Promise.resolve({ ok: true, list });
  }
  return call('catManage', { action: 'updatesList', catId }).then(r => {
    if (!r || r.ok === false) throw new Error((r && r.msg) || '近况加载失败');
    return r;
  });
}
function editUpdate(catId, updateId, data) {
  if (!useCloud()) {
    const c = MOCK_CATS.find(x => x.id === catId);
    if (!c) return Promise.resolve({ ok: false, msg: '猫咪不存在' });
    const i = parseInt(String(updateId).slice(1), 10);
    const tl = c.timeline || [];
    if (!(i >= 0 && i < tl.length)) return Promise.resolve({ ok: false, msg: '近况不存在' });
    tl[i] = { t: tl[i].t || '', c: data.content, photos: data.photos || [] };
    // 时间线头部=最新一条（时间线为唯一展示处，不再维护摘要）
    saveStore(STORE_CATS, MOCK_CATS);
    return mockOk();
  }
  return call('catManage', { action: 'updatesEdit', catId, updateId, content: data.content, photos: data.photos || [] });
}
function deleteUpdate(catId, updateId) {
  if (!useCloud()) {
    const c = MOCK_CATS.find(x => x.id === catId);
    if (!c) return Promise.resolve({ ok: false, msg: '猫咪不存在' });
    const i = parseInt(String(updateId).slice(1), 10);
    const tl = c.timeline || [];
    if (!(i >= 0 && i < tl.length)) return Promise.resolve({ ok: false, msg: '近况不存在' });
    tl.splice(i, 1);
    // 时间线为唯一展示处，删除后无需回退摘要
    saveStore(STORE_CATS, MOCK_CATS);
    return mockOk();
  }
  return call('catManage', { action: 'updatesDelete', catId, updateId });
}

// ---------- 公开：申请成为管理员（无需手抄 openid，云端自动取本人 openid） ----------
function applyAdmin(profile) {
  if (!useCloud()) {
    // 与云端一致：trim 后再校验，纯空格视为未填写
    const p0 = profile || {};
    const t = v => (typeof v === 'string' ? v.trim() : '');
    const realName = t(p0.realName), major = t(p0.major), className = t(p0.className), dorm = t(p0.dorm);
    if (!realName) return Promise.resolve({ ok: false, msg: '请填写姓名' });
    if (!major) return Promise.resolve({ ok: false, msg: '请填写专业' });
    if (!className) return Promise.resolve({ ok: false, msg: '请填写班级' });
    if (!dorm) return Promise.resolve({ ok: false, msg: '请填写宿舍' });
    if (MOCK_ADMINS.find(a => a.openid === MOCK_ME_OPENID)) {
      return Promise.resolve({ ok: false, msg: '你已是管理员' }); // 与云端 adminApply 校验保持一致
    }
    if (MOCK_APPS.find(a => a.openid === MOCK_ME_OPENID && a.status === 'pending')) {
      return Promise.resolve({ ok: false, msg: '你已有待审核的申请' });
    }
    // 与云端一致：只保存 trim 后的值
    MOCK_APPS.push({
      id: 'a' + Date.now(), openid: MOCK_ME_OPENID, status: 'pending', createdAt: Date.now(),
      realName, major, className, dorm, note: t(p0.note)
    });
    saveStore(STORE_APPS, MOCK_APPS);
    return mockOk();
  }
  return call('adminApply', { action: 'submit', profile });
}
// 查询自己当前的申请状态（用于入口分流：已在审核中则提示等待）
function myApplication() {
  if (!useCloud()) {
    const a = MOCK_APPS.find(x => x.openid === MOCK_ME_OPENID && x.status === 'pending');
    return Promise.resolve(a ? { status: 'pending', createdAt: a.createdAt } : null);
  }
  return call('adminApply', { action: 'mine' }).then(r => (r && r.app) || null);
}
// ---------- 超级管理员：待认领申请列表与审批 ----------
function listApplications() {
  if (!useCloud()) {
    return Promise.resolve(MOCK_APPS.filter(a => a.status === 'pending').map(a => ({
      id: a.id, realName: a.realName || '', major: a.major || '', className: a.className || '',
      dorm: a.dorm || '', note: a.note || '', createdAt: a.createdAt
    })));
  }
  return call('adminManage', { action: 'listApply' }).then(r => {
    if (!r || r.ok === false) throw new Error((r && r.msg) || '申请加载失败');
    return r.list || [];
  });
}
function approveApplication(id) {
  if (!useCloud()) {
    const i = MOCK_APPS.findIndex(a => a.id === id && a.status === 'pending');
    if (i < 0) return Promise.resolve({ ok: false, msg: '未找到申请' });
    const a = MOCK_APPS[i];
    if (!MOCK_ADMINS.find(x => x.openid === a.openid)) {
      MOCK_ADMINS.push({ openid: a.openid, realName: a.realName || '新管理员', role: 'editor', major: a.major || '', className: a.className || '', dorm: a.dorm || '', note: a.note || '' });
      saveStore(STORE_ADMINS, MOCK_ADMINS);
    }
    MOCK_APPS.splice(i, 1);
    saveStore(STORE_APPS, MOCK_APPS);
    return mockOk();
  }
  return call('adminManage', { action: 'approveApply', id });
}
function rejectApplication(id) {
  if (!useCloud()) {
    const i = MOCK_APPS.findIndex(a => a.id === id && a.status === 'pending');
    if (i >= 0) { MOCK_APPS.splice(i, 1); saveStore(STORE_APPS, MOCK_APPS); }
    return mockOk();
  }
  return call('adminManage', { action: 'rejectApply', id });
}

module.exports = {
  getCats, getCat, checkAdmin, catManage, addUpdate, listAdmins, adminManage, initAdmin,
  drawRandomCat, likeCat, likeStatus, likeRank,
  submitCat, listSubmissions, approveSubmission, rejectSubmission, checkSubConflict,
  listUpdates, editUpdate, deleteUpdate,
  submitUpdate, listNoteSubmissions, handleNoteSubmission,
  applyAdmin, myApplication, listApplications, approveApplication, rejectApplication
};
