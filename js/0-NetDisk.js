// ==UserScript==
// @name              0-NetDisk
// @version           1.1.3
// @author            Hmjz100、油小猴、Leon406
// @description       基于【网盘直链下载助手】修改 | 下载助手：百度 / 阿里 / 天翼 / 迅雷 / 夸克 | 链接有效性检查与提取码自动填写：百度 / 阿里 / 天翼 / 迅雷 / 夸克 / 蓝奏云
// @source            https://github.com/hmjz100/LinkSwift/
// @require           https://unpkg.com/jquery@3.6.0/dist/jquery.min.js
// @require           https://unpkg.com/sweetalert2@11.4.8/dist/sweetalert2.min.js
// @resource SwalLigt https://unpkg.com/sweetalert2@11.4.8/dist/sweetalert2.min.css
// @resource SwalDark https://unpkg.com/@sweetalert2/theme-dark@5.0.26/dark.min.css
// @require           https://unpkg.com/js-md5@0.7.3/build/md5.min.js
// @require           https://cdnjs.loli.net/ajax/libs/findAndReplaceDOMText/0.4.6/findAndReplaceDOMText.min.js
// @run-at            document-start
// @early-start
// @match             *://*/*
// @exclude           *://baike.baidu.com/*
// @exclude           *://github.com/marketplace/*
// @connect           *
// @connect           localhost
// @connect           baidu.com
// @connect           baidupcs.com
// @connect           aliyundrive.com
// @connect           aliyundrive.net
// @connect           alipan.com
// @connect           alicloudccp.com
// @connect           aliyundrive.cloud
// @connect           189.cn
// @connect           xunlei.com
// @connect           quark.cn
// @connect           lanzoue.com
// @grant             unsafeWindow
// @grant             window.close
// @grant             GM_xmlhttpRequest
// @grant             GM_setValue
// @grant             GM_getValue
// @grant             GM_deleteValue
// @grant             GM_openInTab
// @grant             GM_getResourceText
// @compatible        Chrome
// @compatible        Edge
// @compatible        Firefox
// @compatible        Safari
// @downloadURL  https://github.com/ddvcx/sh/raw/m/js/0-NetDisk.js
// 参考：https://greasyfork.org/zh-CN/scripts/583582-linkswift
// 参考：https://greasyfork.org/zh-CN/scripts/439266-网盘有效性检查
// ==/UserScript==
(function linkSwift($) {
	"use strict";
	if (!/^https?:\/\/(?:(?:pan|yun)\.baidu\.com\/(?:disk\/(?:home|timeline|main|base)|youth\/pan\/main|pfile\/|s\/|aipan\/|share\/|embed\/)|openapi\.baidu\.com\/|www\.(?:aliyundrive|alipan)\.com\/(?:s\/|drive)|cloud\.189\.cn\/web\/|pan\.(?:xunlei\.com|quark\.cn)\/)/.test(location.href)) return;
	const win = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
	const key = "LinkSwift:主代码"; if (window[key]) return; window[key] = true;

	const aria2 = { url: "http://localhost:6800/jsonrpc", token: "", dir: "" };
	const color = "#574AB8";
	const quarkUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) quark-cloud-drive/3.20.0 Chrome/112.0.5615.165 Electron/24.1.3.8 Safari/537.36 Channel/pckk_other_ch";
	const tokenURL = "https://openapi.baidu.com/oauth/2.0/authorize?response_type=token&scope=basic,netdisk&client_id=omiOnr2tYnN9vSyDErcVFWpPU2mZA7YO&redirect_uri=oob&confirm_login=0";
	const swalDefault = { position: "center", heightAuto: false, scrollbarPadding: false, confirmButtonText: "确认", denyButtonText: "拒绝" };
	const toast = Swal.mixin({
		toast: true, position: "top-end", showConfirmButton: false, timer: 3500, timerProgressBar: true, showCloseButton: true,
		didOpen: el => {
			el.addEventListener("mouseenter", Swal.stopTimer);
			el.addEventListener("mouseleave", Swal.resumeTimer);
		}
	});
	const message = Object.fromEntries(["success", "error", "info"].map(icon => [icon, title => toast.fire({ title, icon })]));
	const watchers = [];
	let site, watching = false, scanTimer = 0;

	const base = {
		sleep: time => new Promise(resolve => setTimeout(resolve, time)),

		// once：每个元素只处理一次，否则页面变化时重复处理
		watch(selector, action, once = true) {
			const task = { selector, action, done: once ? new WeakSet() : null };
			watchers.push(task);
			if (!watching) {
				watching = true;
				new MutationObserver(() => { scanTimer ||= setTimeout(base.runWatchers, 100); })
					.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
			}
			base.runTask(task);
		},
		runWatchers() {
			scanTimer = 0;
			watchers.forEach(base.runTask);
		},
		runTask({ selector, action, done }) {
			try {
				$(selector).each((i, el) => {
					if (done?.has(el)) return;
					done?.add(el);
					action($(el));
				});
			} catch (e) {
				console.error("【LinkSwift】", selector, e);
			}
		},

		addStyle(css) {
			$(() => $("<style>").text(css).appendTo(document.documentElement));
		},

		addButton(selector, page, html, place = "prepend") {
			base.watch(selector, element => {
				if (site.detectPage() === page && !$(".pl-button").length) element[place]($(html));
			}, false);
		},

		headers(headers = {}) {
			return { "Cache-Control": "no-cache", "User-Agent": navigator.userAgent, "Origin": location.origin, "Referer": `${location.origin}/`, ...headers };
		},

		request(method, url, { data, headers, type = "json" } = {}) {
			return new Promise((resolve, reject) => {
				GM_xmlhttpRequest({
					method, url: String(url), data, responseType: type, withCredentials: true, timeout: 30000,
					headers: base.headers(headers),
					onload: res => {
						if (type === "json" && res.response && typeof res.response === "object") return resolve(res.response);
						try { resolve(type === "json" ? JSON.parse(res.responseText) : res.responseText); }
						catch { resolve(res.responseText); }
					},
					onerror: () => reject(new Error("网络请求失败")),
					ontimeout: () => reject(new Error("网络请求超时"))
				});
			});
		},
		get: (url, headers, type) => base.request("GET", url, { headers, type }),
		post: (url, data, headers) => base.request("POST", url, {
			data: typeof data === "string" || data instanceof URLSearchParams ? String(data) : JSON.stringify(data),
			headers: { "Content-Type": data instanceof URLSearchParams ? "application/x-www-form-urlencoded" : "application/json", ...headers }
		}),

		// 获取重定向后的最终地址
		getFinal(url, headers) {
			return new Promise((resolve, reject) => {
				let done = false, request;
				const finish = res => {
					if (done || !res.finalUrl) return;
					done = true;
					resolve(res.finalUrl);
					request?.abort?.();
				};
				request = GM_xmlhttpRequest({
					method: "GET", url, headers: base.headers(headers), withCredentials: true, timeout: 30000,
					onreadystatechange: res => { if (res.readyState >= 2) finish(res); },
					onload: res => { finish(res); if (!done) reject(new Error("无法获取跳转地址")); },
					onerror: () => reject(new Error("网络请求失败")),
					ontimeout: () => reject(new Error("网络请求超时"))
				});
			});
		},

		async sendAria2(link, out, header) {
			const data = { id: Date.now(), jsonrpc: "2.0", method: "aria2.addUri", params: [`token:${aria2.token}`, [link], { dir: aria2.dir || undefined, out, header }] };
			try { return !!(await base.post(aria2.url, data)).result; }
			catch { return false; }
		},

		async push(files, name, link) {
			const header = site.headers?.();
			let ok = 0, fail = 0, reason = "";
			for (const file of files) {
				const url = link(file);
				if (!url?.startsWith("http")) reason ||= url;
				else if (await base.sendAria2(url, name(file), header)) ok++;
				else fail++;
			}
			if (fail) message.error(`推送失败 ${fail} 个，请检查 Aria2 配置`);
			else if (ok) message.success(ok === 1 ? "已成功推送至下载器" : `已成功推送 ${ok} 个任务至下载器`);
			else message.error(reason || "未获取到有效的下载链接");
		},

		// 分批并发执行
		async batch(list, size, action) {
			const result = [];
			for (let i = 0; i < list.length; i += size) {
				if (i) await base.sleep(1000);
				result.push(...await Promise.all(list.slice(i, i + size).map(action)));
			}
			return result;
		},

		findReact(dom, traverseUp = 0) {
			const name = dom && Object.keys(dom).find(k => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
			let fiber = name && dom[name];
			if (!fiber) return null;
			if (fiber._currentElement) {
				let owner = fiber._currentElement._owner;
				for (let i = 0; i < traverseUp; i++) owner = owner._currentElement._owner;
				return owner._instance;
			}
			for (let i = 0; i <= traverseUp; i++) {
				do fiber = fiber.return; while (typeof fiber.type === "string");
			}
			return fiber.stateNode || fiber;
		}
	};

	const copy = list => Array.from(list, item => ({ ...item }));
	const checkSelected = list => {
		if (!list.length) throw new Error("提示：<br/>请勾选要下载的文件哦~");
		return list;
	};
	const checkFiles = list => {
		if (!list.length) throw new Error("提示：<br/>请打开文件夹后再勾选文件~");
		return list;
	};

	const $baidu = {
		ua: "pan.baidu.com",
		cache: new Map(),
		headers() { return [`User-Agent:${this.ua}`]; },
		detectPage() {
			const path = location.pathname;
			if (/^\/disk\/home/.test(path)) return "home";
			if (/^\/disk\/main/.test(path)) return "main";
			if (/^\/(s|share)\//.test(path)) return "share";
			return "";
		},
		async getToken() {
			const options = { Origin: "", Referer: "" };
			try {
				let url = await base.getFinal(tokenURL, options);
				if (url.includes("authorize")) {
					const html = await base.get(tokenURL, options, "text");
					const value = name => html.match(new RegExp(`name="${name}"\\s+value="([^"]+)"`))?.[1];
					await base.post(tokenURL, new URLSearchParams({ grant_permissions_arr: "netdisk", bdstoken: value("bdstoken"), client_id: value("client_id"), response_type: "token", display: "page", grant_permissions: "basic,netdisk" }), options);
					url = await base.getFinal(tokenURL, options);
				}
				const token = url.match(/access_token=([^&]+)/)?.[1] || "";
				if (token) GM_setValue("baidu_access_token", token);
				return token;
			} catch {
				return "";
			}
		},
		getSelectedList() {
			try {
				const doc = win.document;
				let list = [];
				const fileList = doc.querySelector(".file-list")?.__vue__?.allFileList;
				if (fileList?.[0]) list = fileList.filter(item => item.selected);
				const selected = doc.querySelector(".wp-s-core-pan")?.__vue__?.selectedList;
				if (selected?.[0]) list = selected;
				const context = win.require?.("system-core:context/context.js")?.instanceForSystem?.list?.getSelected?.();
				if (context?.[0]) list = context;
				return copy(list);
			} catch (e) {
				console.error(e);
				return [];
			}
		},
		checkError(res) {
			if (res.errno === 112) throw new Error("提示：<br/>页面过期了，刷新重试下吧~<br/>代码：" + res.errno);
			if (res.errno === 9019) {
				GM_deleteValue("baidu_access_token");
				throw new Error("提示：<br/>访问令牌已过期，刷新网页后再获取一次吧~<br/>代码：" + res.errno);
			}
		},
		cached(file) {
			const hit = this.cache.get(file.fs_id);
			if (hit?.expires > Date.now()) return !!Object.assign(file, hit.data);
			return false;
		},
		save(file, data) {
			Object.assign(file, data);
			this.cache.set(file.fs_id, { data, expires: Date.now() + 4 * 60 * 60 * 1000 });
		},
		async getFilesUrl(files, token) {
			const pending = files.filter(file => !this.cached(file));
			for (let i = 0; i < pending.length; i += 50) {
				if (i) await base.sleep(1000);
				const part = pending.slice(i, i + 50);
				const url = `https://pan.baidu.com/rest/2.0/xpan/multimedia?method=filemetas&dlink=1&fsids=${encodeURIComponent(JSON.stringify(part.map(f => f.fs_id)))}&access_token=${token}`;
				const res = await base.get(url, { "User-Agent": this.ua });
				if (res.errno !== 0 || !res.list?.length) {
					this.checkError(res);
					throw new Error("提示：<br/>获取下载链接失败，刷新网页后再试试吧~");
				}
				part.forEach(file => {
					const info = res.list.find(item => item.fs_id == file.fs_id);
					if (info) this.save(file, info);
				});
			}
			return files;
		},
		async getShareData() {
			const url = new URL(location.href);
			const locals = win.locals?.dump?.();
			const surl = url.pathname.split("/").pop().replace(/^1(.{22})$/, "$1");
			const data = {
				surl,
				uk: locals?.share_uk?.value,
				id: locals?.shareid?.value,
				token: locals?.bdstoken?.value,
				logid: btoa(document.cookie.split("BAIDUID=")[1]?.split(";")[0] || ""),
				jsToken: win.jsToken,
				sekey: win.currentSekey || win.cache?.list?.config?.params?.sekey
			};
			const res = await base.get(`https://pan.baidu.com/share/tplconfig?fields=sign,timestamp&channel=chunlei&web=1&app_id=250528&clienttype=0&view_mode=1&surl=1${surl}&bdstoken=${data.token}&logid=${data.logid}`);
			return Object.assign(data, res?.data);
		},
		async getShareFilesUrl(files, data) {
			for (const file of files) {
				if (this.cached(file)) continue;
				const url = new URL("https://pan.baidu.com/api/sharedownload?channel=chunlei&clienttype=0&web=1&app_id=250528");
				for (const [k, v] of Object.entries({ sign: data.sign, timestamp: data.timestamp, bdstoken: data.token, logid: data.logid, jsToken: data.jsToken })) url.searchParams.set(k, v);
				const body = new URLSearchParams({ encrypt: 0, product: "share", uk: data.uk, primaryid: data.id, fid_list: JSON.stringify([file.fs_id]) });
				if (data.sekey) body.set("extra", JSON.stringify({ sekey: data.sekey }));
				const res = await base.post(url, body, { "User-Agent": "netdisk;" });
				if (res.errno === 0 && Array.isArray(res.list) && res.list.length) this.save(file, res.list[0]);
				else if (res.errno === 0 && typeof res.list === "string") file.dlink = "获取下载地址失败：此文件过大，需要保存到网盘后下载";
				else {
					this.checkError(res);
					file.dlink = "获取下载地址失败，服务器说：" + (res.errmsg || res.errno);
				}
				await base.sleep(100);
			}
			return files;
		},
		async getFilesList(dirs, token) {
			const files = [];
			let count = 0;
			const walk = async targets => {
				for (const dir of targets) {
					const res = await base.get(`https://pan.baidu.com/rest/2.0/xpan/file?method=list&showempty=1&dir=${encodeURIComponent(dir.path)}&access_token=${token}`, { "User-Agent": this.ua });
					this.checkError(res);
					if (++count % 50 === 0) await base.sleep(3000);
					if (!res.list?.length) continue;
					files.push(...res.list.filter(f => !f.isdir));
					await walk(res.list.filter(f => f.isdir));
				}
			};
			await walk(dirs);
			return files;
		},
		async getLink() {
			const selected = checkSelected(this.getSelectedList());
			const token = GM_getValue("baidu_access_token") || await this.getToken();
			if (!token) {
				message.info("提示：<br/>请在新标签页中授权助手，完成后再点击一次哦~");
				await base.sleep(3300);
				return GM_openInTab(tokenURL, { active: true, insert: true, setParent: true });
			}
			const page = this.detectPage();
			let files = selected.filter(f => !f.isdir);
			if (page === "share") {
				files = await this.getShareFilesUrl(checkFiles(files), await this.getShareData());
			} else if (page) {
				files = files.concat(await this.getFilesList(selected.filter(f => f.isdir), token));
				if (!files.length) throw new Error("提示：<br/>文件夹是空的哦~");
				files = await this.getFilesUrl(files, token);
			} else throw new Error("提示：<br/>页面错误~");
			await base.push(files, v => v.server_filename || v.filename, v => {
				if (!v.dlink?.startsWith("http")) return v.dlink;
				const url = new URL(v.dlink);
				url.searchParams.set("access_token", token);
				return url.href;
			});
		},
		init() {
			base.addButton(".frame-main>div>div>div>div:has(.g-dropdown-button.g-new-create)", "home",
				`<div class="g-dropdown-button pl-button"><div class="g-button g-button-blue color-button"><span class="g-button-right"><span class="text" style="width:60px;">下载助手</span></span></div></div>`);
			base.addButton(".wp-s-agile-tool-bar__header", "main",
				`<div class="wp-s-agile-tool-bar__h-group pl-button"><div class="wp-s-agile-tool-bar__h-action is-need-left-sep is-main color-button"><button type="button" class="u-button nd-file-list-toolbar-action-item u-button--primary u-button--small is-round color-button"><span>下载助手</span></button></div></div>`);
			base.addButton(".module-share-top-bar .x-button-box .g-dropdown-button.tools-more", "share",
				`<a class="g-button tools-share-V20-btn save_btn pl-button color-button" style="padding:0;"><span class="g-button-right" style="padding-left:10px"><span class="text" style="width:auto;">下载助手</span></span></a>`, "after");
			this.clean();
		},
		clean() {
			base.addStyle(`.wp-s-header-user__vip-center,.wp-s-header-user__create-team-content,.app-user-vip-center-box.vip-center-type-2,.wp-s-header__vip-btn-tip,.app-user-vip-center-tip,#web-header-text-s-45,.gOIbzPb,.wp-s-header-user__create-team-title,.web-header-ad-item,.wp-s-header__game-entry,.bd-aside-ad,.btn-img-tips,.nd-operate-guidance,.newIcon,.u-badge__content.is-dot,.wp-side-options.g-clearfix,.wp-s-header-user__drop-channel,.app-download,.g-button[title*="手机"],.yike-entrance,.wp-s-aside-nav__sub-bottom>a.wp-aside-nav__pc-client-button,dd[node-type="header-link"]>[node-type]:not([node-type="disk-home"],[node-type="mbox-homepage"],[node-type="find-apps"]){display:none!important}`);
			base.watch(".wp-s-header__vip-btn, .KQcHyA", tag => tag.text("会员中心"));
			base.watch(".module-operation-content", tag => {
				tag.hide();
				document.querySelector(".operate-guide-close")?.click();
				document.querySelector(".module-canvas")?.click();
			});
			base.watch(`[class*="module-"][class*="-box"]:not(.module-box), [class*="module-"][class*="-mask"]`, tag => tag.hide().find(".close-mask").click());
			base.watch("div.dialog-gray:has(.dialog-close):has(.tip-body):has(~ .module-canvas)", tag => {
				tag.find(".dialog-close").click();
				$(".module-canvas").click();
			});
			base.watch(".wp-s-header ~ div:not([class]):has(.nd-custom-btn)", tag => { if (tag.text().includes("客户端")) tag.remove(); });
			base.watch(".pc-client-fullscreen-modal", tag => tag.hide().find(".pc-client-modal-close").click());
			base.watch(".nd-bottom-right-popover:has(.nd-custom-popover-close)", tag => tag.hide().find(".nd-custom-popover-close").click());
			base.watch("a.tools__item, p.wp-s-aside-nav__main-item-text", tag => {
				const link = tag.closest("a");
				try {
					const url = new URL(link.attr("href"));
					url.search = "";
					url.hash = url.hash.replace(/\?(.*?)(#|$)/, "$2");
					link.attr("href", url.href);
				} catch { }
				if (!tag.is("p")) return;
				if (/插件|相册|笔记/.test(tag.text()) && link.attr("target") !== "_blank") link.hide();
				else tag.text(tag.text().replace("百度", ""));
			});
			base.watch(".__yunguanjia", tag => {
				if (tag.parent().closest(".__yunguanjia").length) return;
				tag.html(`<div class="yunguanjia-list __yunguanjia row g-clearfix _item sel">
					<span type="radio" class="radio-box _radioInput __yunguanjiaRadio"><span class="device-name">添加我的电脑</span></span>
					<div class="__yunguanjiaTips radio-tips" style="display:block;">用电脑下载并登录最新百度网盘客户端，即自动完成添加。
						<a href="//pan.baidu.com/download" target="_blank">下载百度网盘客户端</a>
						<br/>由 <a href="https://github.com/hmjz100/LinkSwift/" target="_blank">LinkSwift</a> 修复该选项
					</div>
				</div>`);
			});
			if (this.detectPage() === "share") base.addStyle(`iframe[src^="/buy/ad"]{display:none!important}
body,.theme-white.init-new,#layoutApp{background-color:#DCEFFE!important;background:#DCEFFE url(https://nd-static.bdstatic.com/m-static/disk-share/widget/pageModule/init-new/image/init-bg_1708266.png) no-repeat center center}
#bd-main .bd-left{background:#ffffffC0;border-radius:10px}
.KPDwCE,.share-list .KPDwCE .AuPKyz{background:transparent!important}
#layoutMain{border-radius:24px}
.frame-content{margin:auto!important}`);
		}
	};

	const $baiduAuthorize = {
		async init() {
			const url = new URL(location.href);
			const params = url.searchParams;
			if (url.pathname === "/oauth/2.0/authorize" && params.get("client_id") === new URL(tokenURL).searchParams.get("client_id")) {
				const dialog = await Swal.fire({
					...swalDefault, icon: "info", title: "提示",
					html: `<p>(◍•ᴗ•◍) 你好呀，为了获取百度网盘文件的下载直链<br/>“下载助手” 需要你的授权，以获取网盘文件的访问令牌</p><br/>
					<p>由于在百度 OAuth 页面使用了其他应用的 Client ID<br/>所以显示的应用名称可能会有所不同，敬请理解</p><br/>
					<p>获取到的令牌仅用于调用百度网盘 API 生成直链<br/>不会用于其他用途，请放心授权</p>`,
					showDenyButton: true, allowOutsideClick: false, allowEscapeKey: false, allowEnterKey: false,
					confirmButtonText: "授权", denyButtonText: "再想想"
				});
				if (dialog.isConfirmed) base.watch("button#auth-allow", element => element[0].click());
			} else if (url.pathname === "/oauth/2.0/login_success" && /basic(\+|,|%20)netdisk/.test(location.href)) {
				const token = location.href.match(/access_token=([^&]+)/)?.[1];
				if (!token) return;
				GM_setValue("baidu_access_token", token);
				await Swal.fire({
					...swalDefault, icon: "success", title: "成功啦", confirmButtonText: "关闭", timer: 5000, timerProgressBar: true,
					html: `<p>(◍•ᴗ•◍) 您已<b>成功授权/授权过</b>脚本获取网盘访问令牌~</p><p>获取到的令牌<b>仅用于调用百度网盘 API 生成直链</b><br/>不会用于其他用途</p><p>5 秒之后将关闭此页面</p>`
				});
				window.close();
			}
		}
	};

	const $aliyun = {
		api: `https://${location.host.replace("www", "api")}/v2/file/get_download_url`,
		headers() { return [`Referer:https://${location.host}/`]; },
		detectPage() {
			if (/^\/drive/.test(location.pathname)) return "home";
			if (/^\/(s|share)\//.test(location.pathname)) return "share";
			return "";
		},
		getSelectedList() {
			const list = document.querySelector(`[class^="node-list-table-view--"]`);
			if (!list) throw new Error("提示：<br/>请切换到列表视图后再获取哦~");
			const props = base.findReact(list, 1)?.pendingProps;
			const keys = String(props?.selectedKeys || "").split(",");
			return copy((props?.dataSource || []).filter(item => keys.includes(item.fileId)));
		},
		async getLink() {
			// 分享页接口受限，只能保存到网盘后下载
			if (this.detectPage() === "share") {
				const save = document.querySelector(`[class*="btn-save--"]`);
				if (!save) throw new Error("提示：<br/>未找到保存按钮，请手动保存到网盘后下载~");
				message.info("提示：<br/>请保存到自己网盘后再去下载哦~");
				await base.sleep(500);
				return save.click();
			}
			const files = checkFiles(checkSelected(this.getSelectedList()).filter(f => f.type === "file"));
			let token;
			try { token = JSON.parse(localStorage.getItem("token")); } catch { }
			if (!token?.access_token) throw new Error("提示：<br/>请先登录网盘~");
			await base.batch(files, 3, async file => {
				const res = await base.post(this.api, { drive_id: file.driveId, file_id: file.fileId }, { "Authorization": `${token.token_type} ${token.access_token}`, "X-Canary": "client=windows,app=adrive,version=v6.0.0" });
				if (res?.code === "AccessTokenInvalid") throw new Error("提示：<br/>访问令牌过期了，请刷新后重试~");
				file.link = res?.url || `获取下载地址失败，服务器说：${res?.code || "未知错误"}`;
			});
			await base.push(files, v => v.name, v => v.link);
		},
		init() {
			const button = style => `<div class="ali-button pl-button" style="${style}">下载助手</div>`;
			base.addButton(`[class^="header--"]>[class^="actions--"]`, "home", button(""), "append");
			base.addButton(`[class^="banner--"]>[class^="right--"]`, "share", button("margin-right:10px;height:36px;padding:1px 30px"));
		}
	};

	const $tcloud = {
		detectPage() {
			if (/^\/web\/main/.test(location.pathname)) return "home";
			if (/^\/web\/share/.test(location.pathname)) return "share";
			return "";
		},
		async getToken() {
			const url = await base.getFinal("https://api.cloud.189.cn/open/oauth2/ssoH5.action");
			const token = url.match(/accessToken=(\w+)/)?.[1];
			if (token) localStorage.setItem("accessToken", token);
			return token;
		},
		getSelectedList() {
			const list = document.querySelector(".c-file-list")?.__vue__?.selectedList;
			const detail = !list && document.querySelector(".info-detail")?.__vue__?.fileDetail;
			return copy(list || (detail ? [detail] : []));
		},
		async getFileUrl(file, token) {
			if (file.downloadUrl) return;
			const time = Date.now();
			const share = file.shareId ? `&shareId=${file.shareId}` : "";
			const sign = `AccessToken=${token}&Timestamp=${time}${share ? "&dt=1" : ""}&fileId=${file.fileId}${share}`;
			try {
				const res = await base.get(`https://api.cloud.189.cn/open/file/getFileDownloadUrl.action?fileId=${file.fileId}${share ? "&dt=1" + share : ""}`,
					{ "Accept": "application/json;charset=UTF-8", "Sign-Type": "1", "Accesstoken": token, "Timestamp": String(time), "Signature": md5(sign) });
				if (res.res_code == 0) file.downloadUrl = res.fileDownloadUrl;
				else if (res.errorCode == "InvalidSessionKey" || res.errorcode == "InvalidSessionKey") {
					localStorage.removeItem("accessToken");
					file.downloadUrl = "登录状态已失效，请重新获取";
				} else if (res.res_code == "ShareNotFoundFlatDir") file.downloadUrl = "请先转存文件，再到我的网盘中下载";
				else file.downloadUrl = "获取下载地址失败 " + (res.res_code || "");
			} catch {
				file.downloadUrl = "获取下载地址失败，刷新后再试试吧~";
			}
		},
		async getLink() {
			const files = checkFiles(checkSelected(this.getSelectedList()).filter(f => !f.isFolder));
			const token = localStorage.getItem("accessToken") || await this.getToken();
			if (!token) throw new Error("提示：<br/>请先登录网盘~");
			await base.batch(files, 15, file => this.getFileUrl(file, token));
			await base.push(files, v => v.fileName, v => v.downloadUrl);
		},
		init() {
			const button = style => `<div class="pl-button tcloud-button" style="${style}">下载助手</div>`;
			base.addStyle(".advertising-mask,a.client-download.nav-block{display:none!important}");
			base.addButton(`[class*="FileHead_file-head-left"]`, "home", button(""));
			base.addButton(".nav-opea", "share", button("height:28px;border-radius:15px"));
		}
	};

	const $xunlei = {
		detectPage() {
			return location.pathname === "/" ? "home" : "";
		},
		getToken() {
			const read = key => {
				const value = localStorage.getItem(key);
				try { return JSON.parse(value); } catch { return value; }
			};
			const keys = Object.keys(localStorage);
			return {
				credentials: read(keys.find(k => k.startsWith("credentials_"))) || {},
				captcha: read(keys.find(k => /^captcha_\w{16}/.test(k))) || {},
				deviceid: String(read("deviceid")).match(/\w{32}/)?.[0]
			};
		},
		getSelectedList() {
			const list = [];
			for (const { __vue__: vue } of document.querySelectorAll(`[class*="SourceListItem__item--"]`)) {
				if (vue?.selected?.includes?.(vue.info.id)) list.push(vue.info);
			}
			return copy(list);
		},
		async getLink() {
			const files = checkFiles(checkSelected(this.getSelectedList()).filter(f => f.kind === "drive#file"));
			if (!this.detectPage()) throw new Error("提示：<br/>页面错误~");
			const { credentials, captcha, deviceid } = this.getToken();
			if (!credentials.access_token) throw new Error("提示：<br/>请先登录网盘后再刷新页面呢~");
			await base.batch(files, 15, async file => {
				if (file.downloadUrl) return;
				try {
					const res = await base.get("https://api-pan.xunlei.com/drive/v1/files/" + file.id, { "Authorization": `${credentials.token_type} ${credentials.access_token}`, "Content-Type": "application/json", "X-Captcha-Token": captcha.token, "X-Device-Id": deviceid });
					file.downloadUrl = res.web_content_link || (res.error_code == 9 ? "页面验证过期了，刷新后再获取吧~" : `获取下载地址失败 ${res.error_description || ""}`);
				} catch {
					file.downloadUrl = "获取下载地址失败，刷新后再试试吧~";
				}
			});
			await base.push(files, v => v.name, v => v.downloadUrl);
		},
		init() {
			base.addButton(`[class^="FileMenu__menu--"]`, "home", `<div class="xunlei-button pl-button"><span style="font-size:13px;">下载助手</span></div>`);
		}
	};

	const $quark = {
		headers() { return [`User-Agent:${quarkUA}`, `Referer:https://${location.host}/`, `Cookie:${document.cookie}`]; },
		detectPage() {
			if (/^\/list/.test(location.pathname)) return "home";
			if (/^\/(s|share)\//.test(location.pathname)) return "share";
			return "";
		},
		getSelectedList() {
			const props = base.findReact(document.getElementsByClassName("file-list")[0])?.props;
			const keys = props?.selectedRowKeys || [];
			return (props?.list || []).filter(item => keys.includes(item.fid)).map(item => ({ ...item, stoken: props.stoken || "" }));
		},
		async getLink() {
			const files = checkFiles(checkSelected(this.getSelectedList()).filter(f => f.file === true));
			const page = this.detectPage();
			const pwd_id = page === "share" && (win.factStat?.ut?.baseParams?.pwd_id || win.factStat?.wa?.customStatParams?.pwd_id || location.pathname.match(/^\/(?:s|share)\/([a-zA-Z0-9]+)/)?.[1]);
			if (!page) throw new Error("提示：<br/>页面错误~");
			if (page === "share" && !pwd_id) throw new Error("错误：<br/>无法提取分享 ID~");
			const data = [];
			for (let i = 0; i < files.length; i += 15) {
				if (i) await base.sleep(1000);
				const part = files.slice(i, i + 15);
				const body = { fids: part.map(f => f.fid) };
				if (pwd_id) Object.assign(body, { fids_token: part.map(f => f.share_fid_token), pwd_id, stoken: part[0].stoken });
				const res = await base.post("https://drive-pc.quark.cn/1/clouddrive/file/download?entry=ft&fr=pc&pr=ucpro", body, { "User-Agent": quarkUA });
				if (res?.code === 31001) throw new Error("提示：<br/>请先登录网盘~");
				if (res?.code === 23018) throw new Error("提示：<br/>超出游客可获取大小限制<br/>请登录后获取哦~");
				if (res?.code !== 0) throw new Error("提示：<br/>获取链接失败了~<br/>代码：" + res?.code);
				data.push(...res.data || []);
			}
			await base.push(data, v => v.file_name, v => v.download_url);
		},
		init() {
			base.addButton(".btn-operate .btn-main", "home",
				`<div class="ant-dropdown-trigger pl-button" style="display:inline-block;margin-right:16px"><div class="ant-upload ant-upload-select ant-upload-select-text"><button type="button" class="ant-btn ant-btn-primary quark-button"><span>下载助手</span></button></div></div>`);
			base.addButton(".share-btns", "share",
				`<button type="button" class="ant-btn btn-file ant-btn-primary pl-button quark-button" style="height:36px;margin-left:16px;border-radius:6px;display:inline-block"><span>下载助手</span></button>`, "append");
			this.clean();
		},
		clean() {
			base.addStyle(`[class*="Activity--video-toolbar-activity"],span[class*="SectionHeaderController--icon-download"],div[class*="DetailLayout--client-download"],.next-box.share-right-side-content,[class*="DetailLayout--container"] .feature-screen,.pc-member-entrance .tips{display:none!important}
div[class*="SectionHeaderController--download-popover"] .ant-popover-arrow{left:75%!important}`);
			base.watch(".ant-modal-content .ant-modal-body .right-wrap", tag => { if (tag.find(".hint").text().includes("客户端")) tag.hide(); });
			base.watch(".pc-member-entrance span.button-text", tag => { if (tag.text() !== "会员中心") tag.text("会员中心"); }, false);
			base.watch(".modal .modal-content .halo-animated-background .halo-content .pay-modal .close, .modal .modal-content .halo-animated-background .halo-content .red-envelope .close", tag => tag[0].click());
		}
	};

	const addCommonStyle = () => {
		base.addStyle(`@media (prefers-color-scheme:light){${GM_getResourceText("SwalLigt")}}`);
		base.addStyle(`@media (prefers-color-scheme:dark){${GM_getResourceText("SwalDark").replace(/#19191a/, "#222226")}}`);
		base.addStyle(`
.swal2-container{z-index:100000}
body.swal2-height-auto{height:inherit}
body.swal2-toast-shown .swal2-container{backdrop-filter:none}
div:where(.swal2-container) div:where(.swal2-popup){border-radius:10px}
div:where(.swal2-container) button:where(.swal2-styled){border-radius:50px}
div:where(.swal2-container) button:where(.swal2-styled):where(.swal2-confirm){background-color:${color};color:#fff}
.swal2-timer-progress-bar{background:${color}33}
.pl-button{transition:all .2s;position:relative;cursor:pointer}
.color-button{background:${color}!important;border:1px solid ${color}!important;display:inline-flex}
.color-button:hover{background:${color}b0!important}
.ali-button{background:${color};font-size:14px;margin-left:20px;padding:8px 16px;height:32px;border-radius:100px;display:flex;align-items:center;justify-content:center;color:#fff}
.ali-button:hover{background:${color}D0}
.tcloud-button{color:#fff;border:1px solid ${color};background:${color};height:30px;padding:0 12px;margin-right:12px;font-size:12px;line-height:28px}
.tcloud-button:hover{background:${color}b0}
.xunlei-button{display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:5px;white-space:nowrap;flex-shrink:0;font-size:14px;color:#fff;background:${color};margin-left:12px;padding:0 12px;height:36px}
.xunlei-button:hover{background:${color}b0}
.quark-button{padding:0 14px;background:${color}!important}
header[style="display:none;"]~.pl-button{display:inline-block;position:fixed;top:.6em;left:65%;z-index:99999}
/* 适配（改）百度网盘会员青春版 */
a.downloadSubtitle,button.downloadSubtitle{background-color:${color}}
a.downloadSubtitle:hover,button.downloadSubtitle:hover,a.downloadSubtitle:disabled,button.downloadSubtitle:disabled{background-color:${color}D0}
/* Webkit, Opera, IE9, Chrome*/
::selection{background:${color}!important;color:#fff!important}`);
	};

	const host = location.host;
	if (/^(pan|yun)\.baidu\.com$/.test(host)) site = $baidu;
	else if (host === "openapi.baidu.com") site = $baiduAuthorize;
	else if (/^www\.(aliyundrive|alipan)\.com$/.test(host)) site = $aliyun;
	else if (host === "cloud.189.cn") site = $tcloud;
	else if (host === "pan.xunlei.com") site = $xunlei;
	else if (host === "pan.quark.cn") site = $quark;
	if (!site) return;

	addCommonStyle();
	site.init();
	if (!site.getLink) return;
	let busy = false;
	$(document).on("click", ".pl-button", async e => {
		e.preventDefault();
		e.stopPropagation();
		if (busy) return;
		busy = true;
		message.info("正在获取链接 ...");
		try {
			await site.getLink();
		} catch (err) {
			console.error("【LinkSwift】", err);
			message.error(err?.message || "获取链接失败，请稍后重试~");
		} finally {
			busy = false;
		}
	});
})($ ?? jQuery);
// 网盘有效性检查
(function netDiskChecker($) {
    'use strict';
    if (window.self !== window.top) return;

    const CACHE_TIME = 86400 * 1000, CONCURRENCY = 5, RETRY = 2, RETRY_DELAY = 4000;
    const passMap = {};
    const codeRule = "(?:\\s*[\\(（]?(?:(?:提取|访问|訪問|密)[码碼]|Code:)\\s*[:：﹕ ]?\\s*|[?&](?:pwd|password)=|#)([a-zA-Z\\d]{4,8})";

    // 网络请求库 GM_xmlhttpRequest
    function http(url, data, headers) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: data === undefined ? "GET" : "POST",
                url, data, headers, timeout: 15000,
                onload: res => resolve(res.responseText),
                onerror: reject,
                ontimeout: reject
            });
        });
    }
    const json = async (url, data, headers) => JSON.parse(await http(url, data, headers));
    const jsonType = { "Content-Type": "application/json" };
    const has = (text, ...words) => words.some(word => text.includes(word));

    async function checkBaidu(url) {
        const text = await http(url);
        if (text.includes("过期时间：")) return 1;
        if (text.includes("输入提取")) return 2;
        return has(text, "不存在", "已失效") ? -1 : 1;
    }

    /**
     *  配置网盘参数 网盘名
     *  reg 匹配正则
     *  prefix shareId前缀
     *  check 有效性检测函数
     *  状态：-1 失效，0 未知，1 有效，2 需提取码，11 部分违规
     **/
    const rules = {
        baidu: {
            reg: /(?:https?:\/\/)?(?:e?yun|pan)\.baidu\.com\/s\/([\w\-]{5,})(?!\.)/i,
            prefix: "https://pan.baidu.com/s/",
            check: id => checkBaidu("https://pan.baidu.com/s/" + id)
        },
        baidu2: {
            reg: /(?:https?:\/\/)?(?:e?yun|pan)\.baidu\.com\/(?:share|wap)\/init\?surl=([\w\-]{5,})(?!\.)/i,
            prefix: "https://pan.baidu.com/share/init?surl=",
            check: id => checkBaidu("https://pan.baidu.com/share/init?surl=" + id)
        },
        lanzou: {
            reg: /(?:https?:\/\/)?(?:[\w\-]+\.)?lan(?:zou?|.v|z).?\.com\/([\w\-]{7,})(?!\.)\/?/i,
            prefix: "https://leon.lanzoue.com/",
            async check(id) {
                const text = await http(this.prefix + id);
                // 请求限制
                if (!text) return 0;
                if (text.includes("输入密码")) return 2;
                return has(text, "来晚啦", "不存在", "链接失效") ? -1 : 1;
            }
        },
        aliyun: {
            reg: /(?:https?:\/\/)?www\.ali(?:pan|yundrive)\.com\/s\/([\w\-]{8,})(?![.\/])/i,
            prefix: "https://www.aliyundrive.com/s/",
            async check(id) {
                const res = await json("https://api.aliyundrive.com/adrive/v3/share_link/get_share_by_anonymous", JSON.stringify({ share_id: id }), jsonType);
                // 网盘ShareLink异常
                if (res.code?.includes("ShareLink")) return -1;
                // 其他状态未知，下次重新请求
                return res.code || res.file_count === 0 ? 0 : 1;
            }
        },
        aliyun2: {
            reg: /(?:https?:\/\/)?www\.ali(?:pan|yundrive)\.com\/t\/([\w\-]{8,})(?![.\/])/i,
            prefix: "https://www.aliyundrive.com/t/",
            async check(id) {
                const res = await json("https://api.aliyundrive.com/adrive/v1/share/getByAnonymous?share_id=" + id, JSON.stringify({ share_id: id }), jsonType);
                return res.code && has(res.code, "Exceed", "Share") ? -1 : 1;
            }
        },
        ty189: {
            reg: /(?:https?:\/\/)?cloud\.189\.cn\/(?:t\/|web\/share\?code=)([\w\-]{8,})(?!\.)/i,
            prefix: "https://cloud.189.cn/t/",
            async check(id) {
                const form = new FormData();
                form.append("shareCode", id);
                const text = await http("https://api.cloud.189.cn/open/share/getShareInfoByCodeV2.action", form);
                // 请求限制
                if (!text) return 0;
                if (has(text, "ShareInfoNotFound", "ShareNotFound", "FileNotFound", "ShareExpiredError", "ShareAuditNotPass")) return -1;
                return text.includes("needAccessCode") ? 2 : 1;
            }
        },
        quark: {
            reg: /(?:https?:\/\/)?pan\.quark\.cn\/s\/([\w\-]{8,})(?!\.)/i,
            prefix: "https://pan.quark.cn/s/",
            async check(id) {
                const res = await json("https://drive-h.quark.cn/1/clouddrive/share/sharepage/token?pr=ucpro&fr=pc", JSON.stringify({ pwd_id: id, passcode: "" }));
                if (res.message.includes("需要提取码")) return 2;
                if (!res.message.includes("ok")) return -1;
                const { data } = await json(`https://drive-h.quark.cn/1/clouddrive/share/sharepage/detail?pwd_id=${id}&stoken=${encodeURIComponent(res.data.stoken)}&_fetch_share=1`);
                const { status, partial_violation: partial } = data.share;
                if (status == 1) return partial ? 11 : 1;
                // 无违规正常
                if (status == 3) return partial ? -1 : 1;
                return status > 1 ? -1 : 0;
            }
        },
        xunlei: {
            reg: /(?:https?:\/\/)?pan\.xunlei\.com\/s\/([\w\-]{25,})(?!\.)/i,
            prefix: "https://pan.xunlei.com/s/",
            async check(id) {
                const client = "Xqp0kJBXWhwaTpB6", device = "925b7631473a13716b791d7f28289cad";
                const { captcha_token } = await json("https://xluser-ssl.xunlei.com/v1/shield/captcha/init", JSON.stringify({
                    client_id: client,
                    device_id: device,
                    action: "get:/drive/v1/share",
                    meta: { package_name: "pan.xunlei.com", client_version: "1.45.0", captcha_sign: "1.fe2108ad808a74c9ac0243309242726c", timestamp: "1645241033384" }
                }));
                const text = await http("https://api-pan.xunlei.com/drive/v1/share?share_id=" + id, undefined, { "x-captcha-token": captcha_token, "x-client-id": client, "x-device-id": device });
                // 请求限制
                if (!text) return 0;
                if (has(text, "NOT_FOUND", "SENSITIVE_RESOURCE", "EXPIRED")) return -1;
                return text.includes("PASS_CODE_EMPTY") ? 2 : 1;
            }
        }
    };
    for (const rule of Object.values(rules)) rule.global = new RegExp(rule.reg.source, "gi");

    /** 检测缓存与队列 **/
    const getItem = (source, id) => GM_getValue("$check", {})[source + "#" + id];
    const tasks = new Map();
    const queue = [];
    let running = 0;

    function pump() {
        while (running < CONCURRENCY && queue.length) {
            running++;
            queue.shift()().finally(() => {
                running--;
                pump();
            });
        }
    }

    function checkLink(source, id, pwd) {
        const key = source + "#" + id;
        const item = getItem(source, id);
        // 失效链接不再请求，有效及带密码链接 1 天内更新
        if (item && (item.check_state < 0 || (item.check_state >= 1 && Date.now() - item.check_time < CACHE_TIME))) return Promise.resolve(item.check_state);
        if (!tasks.has(key)) {
            tasks.set(key, new Promise(resolve => {
                let times = 0;
                const run = async () => {
                    let state = 0;
                    try { state = await rules[source].check(id); } catch (e) { console.warn("网盘检测失败", key, e); }
                    if (state) {
                        // 写入前重新读取，避免覆盖其他标签页的记录
                        const db = GM_getValue("$check", {});
                        db[key] = { share_id: id, share_source: source, check_state: state, pwd: pwd || "", check_time: Date.now() };
                        GM_setValue("$check", db);
                    } else if (times++ < RETRY) {
                        setTimeout(() => { queue.push(run); pump(); }, RETRY_DELAY);
                        return;
                    } else {
                        tasks.delete(key);
                    }
                    resolve(state);
                };
                queue.push(run);
                pump();
            }));
        }
        return tasks.get(key);
    }

    /** 链接识别与标注 **/
    function findCode(id, link, getText) {
        const reg = new RegExp(id + "[^\\s\\u4e00-\\u9fa5]*?" + codeRule);
        return link?.href.match(/(?:[?&](?:pwd|password)=|#)([a-zA-Z\d]{4,8})(?![\w%\/=])/)?.[1]
            || passMap[id]
            || link?.textContent.match(new RegExp(codeRule))?.[1]
            // 网盘页面不提取密码
            || (location.host !== "pan.baidu.com" ? getText().match(reg)?.[1] : "");
    }

    function createNode(source, id) {
        const node = document.createElement("span");
        node.className = "one-pan-tip";
        node.dataset.source = source;
        node.dataset.id = id;
        return node;
    }

    const skip = el => !/^(SCRIPT|STYLE|TEXTAREA|SELECT|NOSCRIPT)$/i.test(el.nodeName) && !el.isContentEditable && !el.classList?.contains("one-pan-tip");

    function scan() {
        const body = document.body;
        const content = body.textContent;
        // 文本链接
        for (const [source, rule] of Object.entries(rules)) {
            if (!rule.reg.test(content)) continue;
            findAndReplaceDOMText(body, {
                find: rule.global,
                filterElements: skip,
                replace(portion, match) {
                    if (portion.index) return "";
                    const node = createNode(source, match[1]);
                    node.textContent = rule.prefix + match[1];
                    return node;
                }
            });
        }
        // 补超链接
        for (const link of body.querySelectorAll("a[href]:not([one-link-mark])")) {
            // SVG 链接的 href 非字符串
            if (typeof link.href !== "string") continue;
            // 知乎卡片不处理
            if (link.classList.contains("LinkCard") || link.querySelector(".one-pan-tip") || link.closest(".one-pan-tip")) continue;
            const href = link.href.replace("#list/path=%2F", "");
            const found = Object.entries(rules).find(([, rule]) => rule.reg.test(href));
            if (!found) continue;
            link.setAttribute("one-link-mark", "yes");
            $(link).wrapInner(createNode(found[0], href.match(found[1].reg)[1]));
        }
        // 检查链接状态并加上超链接
        let text;
        const getText = () => text ??= body.innerText.replaceAll("如遇到有带x的提取码请手打输入", "提取码");
        for (const node of body.querySelectorAll(".one-pan-tip:not([one-tip-mark])")) {
            node.setAttribute("one-tip-mark", "yes");
            const { source, id } = node.dataset;
            const link = node.closest("a");
            const pwd = findCode(id, link, getText);
            let url = rules[source].prefix + id + (pwd ? (source === "ty189" ? "#" : "?pwd=") + pwd : "");
            // 修复https://pan.baidu.com/share/init?surl=xxxxxxx
            url = url.replace("/share/init?surl=", "/s/1");
            if (link) link.href = url;
            else $(node).wrap($("<a>", { href: url, target: "_blank" }));
            checkLink(source, id, pwd).then(state => node.classList.add("one-pan-tip-" + ({ "1": "success", "2": "lock", "11": "partial", "-1": "error" }[state] || "other")));
        }
    }

    // 百度知道、discourse 页面的提取码
    function collectCodes() {
        for (const el of document.querySelectorAll(".ikqb-reply-yun[data-href]")) {
            passMap[el.dataset.href.split("/").pop()] = el.dataset.code;
        }
        for (const link of document.querySelectorAll("a.inline-onebox,a.onebox")) {
            const code = link.parentElement.textContent.match(/提取码: *(\w+)\b/)?.[1];
            if (code) passMap[link.href.split(/[?#]/)[0].split("/").pop()] = code;
        }
    }

    /** auto_fill **/
    const opt = {
        baidu: { host: /(pan|yun)\.baidu\.com/, input: ['#accessCode'], button: ['#submitBtn'] },
        aliyun: { host: /www\.(aliyundrive|alipan)\.com|alywp\.net/, input: ['.ant-input[placeholder="请输入提取码"]'], button: ['.button--fep7l', 'button[type="submit"]'] },
        lanzou: { host: /lanzou[a-z]\.com/, input: ['#pwd'], button: ['.passwddiv-btn', '#sub'] },
        ty189: { host: /cloud\.189\.cn/, input: ['.access-code-item #code_txt'], button: ['.access-code-item .visit'] },
        xunlei: { host: /pan\.xunlei\.com/, input: ['.pass-input-wrap .td-input__inner'], button: ['.pass-input-wrap .td-button'] },
        quark: { host: /pan\.quark\.cn/, input: ['.ant-input[placeholder="请输入提取码，不区分大小写"]'], button: ['button[type="button"]'] }
    };

    function autoFill() {
        //根据域名检测网盘类型
        const type = Object.keys(opt).find(name => opt[name].host.test(location.hostname));
        if (!type) return;
        const query = new URLSearchParams(location.search);
        let pwd = query.get("pwd") || location.hash.slice(1).replace("/list/share", "");
        // 从本地数据库查找
        if (!/^[a-z\d]{4,8}$/i.test(pwd)) {
            const id = query.get("surl") || query.get("code") || location.pathname.split("/").pop();
            // 百度有两种格式,默认没找到,查找baidu2
            pwd = (getItem(type, id) || (type === "baidu" && getItem("baidu2", id.replace(/^1/, ""))))?.pwd;
        }
        if (pwd) doFill(opt[type], pwd);
    }

    //自动填写密码
    function doFill({ input: inputs, button: buttons }, pwd) {
        const find = list => list.map(s => document.querySelector(s)).find(Boolean);
        let times = 10;
        const timer = setInterval(() => {
            const input = find(inputs);
            if (!input || input.offsetParent === null) {
                if (--times <= 0) clearInterval(timer);
                return;
            }
            clearInterval(timer);
            const lastValue = input.value;
            input.value = pwd;
            //Vue & React 触发 input 事件
            input._valueTracker?.setValue(lastValue);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            setTimeout(() => find(buttons)?.click(), 1000); //1秒后点击按钮
        }, 800);
    }

    const styleText = () => ".one-pan-tip{cursor:pointer}" +
        ".one-pan-tip::before{background-position:center;background-size:100% 100%;background-repeat:no-repeat;box-sizing:border-box;width:1em;height:1em;margin:0 1px .15em 1px;vertical-align:middle;display:inline-block}" +
        ".one-pan-tip-error{text-decoration:line-through}" +
        Object.entries(icons).map(([name, data]) => `.one-pan-tip-${name}::before{content:'';background-image:url(data:image/png;base64,${data})}`).join("");

    //网盘状态icon资源
    const icons = {
        success: "iVBORw0KGgoAAAANSUhEUgAAACYAAAAmCAYAAACoPemuAAACrUlEQVR4Xt2Yu2sUQRzHV/BFxNzMXhEQkRAEJbd763+gnYIWVjYitrYBC8FaSzttFBs7LQQLMdnZ3SSKWFhoYWFvOl+IoImJ5283Znf2O7PPmz3QL3zIcff9PZidnUcs63/V4Nm07QTskhvaC8PAvuoIfu7Y0tQh9E1EjmD3qIn1YWiP6G8xESHsNYw3qtlodv9wmavFa+Kt9keu35vDvGNpGPAnWKgtruDrmL+V3IBvYfKxoSkwEPYZrFVPI2uXt6JJahAn4texbKW6bmoHJ+xdwNqFooBNTNAlWF8rmlMPMLBzoorm5h9ae5WgSSHYXewnFb3K5t/AuoQlo6aYTRLvEhU7BW1nt7EnGi32CI0GebVThz5/0fye4C1rRo1W9w00GkGw93KdOZ/3FI+E7E1UNcxtoDn7Dus4Pj+LvlyMzxYydwdvIzW1khXY1syidaDGAGSnEc+3T2sMKiG/QWvOYTrKqL9JUFNvpX5Soa+A71mAYJc1hhx0EPSlGhTDP6En8QX8jeyLlYyUxlvARhroBPyKxgDwO1KtRPR9rjk3YEvoqfn4ZDbTYFoqzmsMeQoWQGr487aHp0uCLCVPBW5g/0iD531+BA1FSDVT0ZwL8LuGjy+FpsLHXCI0FFK14VqtHl+Gz0QuWXJxQFMRFc0p/gaciqzdmOwDmkrRzLm2j08GcyZCUyXSyLnPe7z145OQ+0nlrarGOnhNpkEJg5fTNvaUKL73oXlSxIOC/eSEAZPi6FNrH/aiyMRcaYIn2GPsQSs3ZCcxuDOEvYX1S0Ur8DUliWHiuyvWrSU34hcxmUF+Y73GMj3n6BSS33bGEe3698dt8MSL/iheiDG3EVGDt+LbDBYtg+brz+PiYB9zdSa6B96kwmvEN+LX3xGN/+/xNTmfvbb2YMw/rz8ZKxg+Um5CmgAAAABJRU5ErkJggg==",
        error: "iVBORw0KGgoAAAANSUhEUgAAACYAAAAmCAYAAACoPemuAAACm0lEQVR4Xu2Xv47TQBDGfSf+iGQdCSS4gpKr4I6TvQl0lLwEb0HFS9BQ09JR8wQ0UNDQIihAoCsgdhJfOHF3ZsaSrfG36/U6cVIgPumnKPbM7Hh2Z70Ogv/aotI4fJPqcDrXYT4fE/S7oN+ZDpczrb4u9PAx+mxEeRDspFH4jgbO0w7kD0b5/L66hfF6URqpV10TQrii9HCXMPbK4oA4yHqoFzhGJ2XjQWQG7YdEhz9xPC9lR4OIpu4CA/ZJEodfcNxWYZBNQQ//FsduVP9ryk1+GFzHHAzNYvUaHTcNdzvmURPd3UWnPvCZgUQPn2E+lWgnf48OSKKv3ilsPRtDVsO1D/4eO6rmcsRBWGcT00ZyAoPRa+o72kjm++qmtK+Ehg1cSJ+m5DApujZFGxM1lT6Fklh9NA3tnE+wEvX7WFm6lmIMG5ltOunGDA1dcKWkPyfL17FSSce40reQT+dYqE0rnyLkf2qmXxYfJ9K/EJ+n0MgHrFyp1GtNmWCcVStWkD+ESml1ijbe3BvdkLFWTmxpW7BBc7e2gXH4KTM0asPsPnVW/++3CUukfxnkBxq5wEqV3YdrjhsCfV1I30LTSD1CoyYwqdRc6F6bMPJnUl+rldDQhjl99s0TK5d6TOs0Gj6VPpXanowbRNq3bZ74hjhtiU/GO9K+0uJguIfGElmt1Jy+Jqppben8T6WdVXz8sDhVcHL0Xv2G111wTP4QxusSzMNQroPL6LQF/M79tHZeWpw3Aq87HN+pZIUNtysL3TGpUvRhcozB+oKTyu8GV3BMb/FHKQZdF+f5vouyw4FuaXVvaIl8wPhri7aK53z8xcE8+YzxetfJ0bXb9OTLtr3pnF/g8egJzdsuxtiajg+CPTrk7dvfKf+Q/gIqVFE2PCWqFwAAAABJRU5ErkJggg==",
        lock: "iVBORw0KGgoAAAANSUhEUgAAACYAAAAmCAYAAACoPemuAAABwUlEQVR4Xu1XvUoDQRA+0EoMub+oJBpv9wQLFSzsbASfwc4nsLMwcffERPEJbH0BQXwG2zQWEmttRIuA2Ch2Ohs4vMzueUncjRDug6/Zmdnvy85m99aycuQYIzi0XnWr9RU8/i/wKLv3aPTlUY4IY4S94HzjcEK+KptR0yH8HNcbgVNlm1g8iy5hj3ge7cCiom1OwC5LwcGcHTTs4kK04YcNyZxDDs/wXNoAe+qzR5DwZ5wTA1q4i83hHD0o7U33CIVHmUIu4afJGmhpC+f8GSBykRQpl5tTOEcF8QOMrhr8/d/jycUewvE0uJRfGTUGAm3YYy1BWL07HE9Dkda24zowpr+VRuCFx93NaoIujTpYry/Asj8ke2yE8/sVrJsJ6O2HNJFmwgW+hnUzMZix7oX8ChygxrQxdATMED4r5aTQqLFChXlSLWE3OE9Fo8Ysa2dCruUM56lo1Jgd8HVc61L2hvNUNGpM0LK2JuM6OOmvcTyNxo1B7m1c5y81FXE1c2MCubH++PPk8sXFL8XVHIEx+PztvhX5Ex7/jSMxNgyHMgbnUQdPpJs2iRaxbib85VpB/YzXQz880f8dnyPHuOIbV69cHR4KWOMAAAAASUVORK5CYII=",
        partial: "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",
        other: "iVBORw0KGgoAAAANSUhEUgAAACYAAAAmCAYAAACoPemuAAAD5UlEQVR4Xr2YT2jTUBzHMxR0wmDaNXndxIk6EA9TEPQo/rns5MHtJjK2JrHrhhcRBP/cRHYTFMXDQBAVdhVBBGEHDx48iHhQEQ8DFYS5Jenabd3i71eX9uXbpE3S6gce697vb977vT+JoiTAVZSOwlhPr2WIT+v5jLt8UbgONdsUboH+rk5k3JUJ4Vq6pv8a6+lC+7Zjm+nhNQrKCcRpnLxjimfor2VKo+kBJyBg3MY+LFN7i/4TUcrVB8BgPJW2ITbo/zX+zdOJemhTzHf3Y6xIcB1xraBTbpv9s4uGuh/tZGxTm+JpRPta0x6iTUPcEWVL0NQVc/y06mHUb8b8yO7OyqgG+LQN7T3qhxKUFDl4hXpxoQfuDJpmx1BfoG4dQUPv6OkjqNcKgaOXTZ1CvSo0KnUGPA2o1w7KE/DwlCzXNeopTlbVMKliTt2HemFY+b7UgpHZ40ykhTt1YBvKg1jJ+WdnjZJFnbq6sgxtBnUQ2tnH3Mn6qee2wf165hzaIBj3u9G7oypc1NUzsrBETyLZBkL71rxsw1sI12d9catzaCtjG+pdeKhCVYjOSk32Jzojr3i6/MQoXzZSx2V/KEdw1Lz+DrmTz0LZKAh55aLMgxbSm1ry6m2Uy1immJFzcAwxrfwe7+6XO6nNoiEi6a6jzIPq72otkPYU5TK8WOQcVnkRYK1YRuogGiaBpvub55OOLhPlSFmaBd7nfB1B9ZIEOgOveT65flEeBOl+lQfItwtHddIISuqDHID3R9QJgnTv+RILWxFJKMu3EboGobwRli4uhyZGv8toEBXfGUtXbpQ3g2xyvsTkqawUXUJa9WHr4oYvMfkymLT4HVO7VHWqa09QHgWyfe1LDK85aBAFKvDBJTNznlshmzmK8ihUzlY5D37FkjtorifR6H9QkHLgJBWX3vvkxHhfQ6N/jW3uOuQbHFP8PfhxOt3RvdvBtinuTWUrjfZJ7I8CXp2qpw+/rciCJBttzV77gbJG8HuAHLtuVeNG6w4pkW6hzPKFVF/VjusjBhiXVvgtnwJ1zskKcUeNjyK6viy4Qff2ECy6RDYcLQ/MPlSxDRSyqbNyLG6hNxs335VCZf5qg3qtUtTFCYxDF8ufqOeDFB6gEX+/QL2k0JQ/Rv+Ry4a/e6Fx5fuXod1B3TiQn3X0G7tc6PXtOTqpJGjypyTx6MtQtHdHJ7tzEPcpr0UeKcQZ1057XwqD2ubG/JGSneajzDK1cfp7nabrJZ8g+Pblb9pnjBcLXv7NvpHFaTx1S6PpAYyTmOERZQs5LmGgqI0TohKYRr9thQLdD6sbuVW+1xriHSV1DH004w9PygmOZFyzWwAAAABJRU5ErkJggg=="
    };

    // 入口
    $(() => {
        $("<style>").text(styleText()).appendTo(document.head);
        // 移除知乎错误的attr
        if (location.host.endsWith("zhihu.com")) setTimeout(() => $("div").removeAttr("href"), 5000);
        let timer = 0;
        const observer = new MutationObserver(() => { timer ||= setTimeout(run, 1000); });
        function run() {
            timer = 0;
            try {
                collectCodes();
                scan();
            } catch (e) {
                console.error("网盘链接识别失败", e);
            }
            observer.takeRecords(); // 忽略本次扫描产生的变化
        }
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        run();
        autoFill();
    });
})($ ?? jQuery);
