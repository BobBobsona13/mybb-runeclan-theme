/* RuneClan for MyBB, by Beyondchat Team */
(function () {
	'use strict';
	var doc = document;
	function each(list, fn) { Array.prototype.forEach.call(list, fn); }

	/* ---- levels: 1 to 99, worked out from a member's post count; level 99 takes 5,000 posts ---- */
	var TOP = 99, GOAL = 5000;
	function need(level) { return Math.round(Math.pow((level - 1) / (TOP - 1), 2) * GOAL); }
	function level(posts) { var l = 1; while (l < TOP && posts >= need(l + 1)) { l++; } return l; }
	function plate(posts, label) {
		var l = level(posts), from = need(l), to = need(l + 1), box = doc.createElement('span'), b = doc.createElement('b'), bar = doc.createElement('i'), fill = doc.createElement('u');
		box.className = 'rc-level' + (l === TOP ? ' rc-max' : '');
		b.textContent = label + ' ' + l;
		fill.style.width = (l === TOP ? 100 : Math.max(3, (posts - from) / (to - from) * 100)) + '%';
		box.title = l === TOP ? label + ' ' + TOP : (to - posts) + ' more posts to level ' + (l + 1);
		bar.appendChild(fill); box.appendChild(b); box.appendChild(bar);
		return box;
	}
	function number(text) { return parseInt(String(text).replace(/[^\d]/g, ''), 10); }
	function levels() {
		each(doc.querySelectorAll('.rc-level[data-posts]'), function (slot) {
			var posts = number(slot.getAttribute('data-posts'));
			if (!isNaN(posts)) { slot.parentNode.replaceChild(plate(posts, slot.getAttribute('data-label')), slot); }
		});
	}
	function profile() {
		/* on a profile the post count sits in the row that links to the member's posts */
		var link = doc.querySelector('.rc-page-member #content a[href*="action=finduser&"]'), row = link && link.closest('tr');
		var name = doc.querySelector('.rc-page-member #content fieldset .largetext');
		if (row && row.cells.length > 1 && name) {
			var count = (row.cells[1].textContent.match(/\d[\d,.\s]*/) || [''])[0];
			if (count) { name.insertAdjacentElement('afterend', plate(number(count), 'Level')); }
		}
	}

	/* ---- members without a picture wear the helm ---- */
	function helms() {
		var base = (window.imagepath || 'images') + '/runeclan/slots/avatar.png';
		each(doc.querySelectorAll('img[src*="default_avatar"]'), function (img) { img.src = base; });
	}

	/* ---- dark group colours and [color=navy] text are lifted until they read on slate (4.5:1) ---- */
	var PANEL = [27, 48, 59];
	function parse(s) { var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(s || ''); return m ? [+m[1], +m[2], +m[3]] : null; }
	function lum(c) {
		var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
		return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
	}
	function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
	function lighter(c) {
		var k = 0, out = c;
		while (k < 1 && contrast(out, PANEL) < 4.5) { k += 0.06; out = c.map(function (v) { return Math.min(255, Math.round(v + (255 - v) * k)); }); }
		return 'rgb(' + out.join(',') + ')';
	}
	function colours() {
		each(doc.querySelectorAll('#content [style*="color"]'), function (el) {
			if (!el.style.color || el.style.backgroundColor || el.closest('.sceditor-container')) { return; }
			var c = parse(getComputedStyle(el).color);
			if (c && contrast(c, PANEL) < 4.5) { el.style.color = lighter(c); }
		});
	}

	/* the same while you type: a style sheet inside the editor does it, so the post keeps the colour you picked */
	function editors() {
		each(doc.querySelectorAll('.sceditor-container iframe'), function (frame) {
			var d = frame.contentDocument, sheet, probe;
			if (!d || !d.body || !window.MutationObserver || frame.getAttribute('data-rc')) { return; }
			frame.setAttribute('data-rc', '1');
			sheet = d.head.appendChild(d.createElement('style'));
			probe = doc.createElement('span');
			function shade() {
				var css = '', seen = {};
				doc.body.appendChild(probe);
				each(d.querySelectorAll('font[color]'), function (el) {
					var value = el.getAttribute('color').replace(/["\\{}<]/g, ''), c;
					if (seen[value]) { return; }
					seen[value] = true;
					probe.style.color = ''; probe.style.color = value;
					c = probe.style.color && parse(getComputedStyle(probe).color);
					if (c && contrast(c, PANEL) < 4.5) { css += 'font[color="' + value + '"]{color:' + lighter(c) + '}'; }
				});
				doc.body.removeChild(probe);
				if (sheet.textContent !== css) { sheet.textContent = css; }
			}
			shade();
			new MutationObserver(shade).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['color'] });
		});
	}

	/* ---- the User CP and Mod CP menu folds down to its title on narrow screens ---- */
	function menu() {
		var item = doc.querySelector('#content a[class*="cp_nav_item"]'), box = item && item.closest('table.tborder'), head = box && box.querySelector('.thead'), button;
		if (!head) { return; }
		button = doc.createElement('button');
		button.type = 'button';
		button.className = 'rc-fold';
		button.setAttribute('aria-label', head.textContent.trim());
		button.setAttribute('aria-expanded', 'false');
		button.addEventListener('click', function () { button.setAttribute('aria-expanded', String(box.classList.toggle('rc-open'))); });
		head.appendChild(button);
		box.classList.add('rc-menu');
	}

	/* ---- sparks drift up across the banner; they rest while it is off screen ---- */
	/* a table that is wider than its frame fades at the edge until it has been slid to the end */
	function slides() {
		each(doc.querySelectorAll('#content table.tborder'), function (t) {
			function mark() { t.classList.toggle('rc-more', t.scrollWidth - t.clientWidth - t.scrollLeft > 6 && getComputedStyle(t).overflowX === 'auto'); }
			mark();
			t.addEventListener('scroll', mark, { passive: true });
			window.addEventListener('resize', mark);
		});
	}
	function sparks() {
		var banner = doc.querySelector('.rc-banner'), canvas, ctx, list = [], w, h, last = 0, frame = 0, seen = true;
		if (!banner) { return; }
		canvas = doc.createElement('canvas');
		ctx = canvas.getContext && canvas.getContext('2d');
		if (!ctx) { return; }
		canvas.setAttribute('aria-hidden', 'true');
		banner.insertBefore(canvas, banner.firstChild);
		function spark(anywhere) { return { x: Math.random() * w, y: anywhere ? Math.random() * h : h + 6, r: 0.6 + Math.random() * 1.7, v: 9 + Math.random() * 24, p: Math.random() * 6.283, s: 6 + Math.random() * 16 }; }
		function size() {
			var ratio = Math.min(window.devicePixelRatio || 1, 2), n;
			w = banner.clientWidth; h = banner.clientHeight;
			canvas.width = w * ratio; canvas.height = h * ratio;
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
			n = Math.min(70, Math.round(w * h / 9000));
			while (list.length < n) { list.push(spark(true)); }
			list.length = n;
		}
		function draw(now) {
			var dt = Math.min((now - (last || now)) / 1000, 0.05);
			last = now;
			ctx.clearRect(0, 0, w, h);
			list.forEach(function (f, i) {
				f.y -= f.v * dt; f.p += dt * 1.4;
				if (f.y < -6) { list[i] = f = spark(false); }
				ctx.globalAlpha = (0.35 + 0.45 * Math.abs(Math.sin(f.p))) * Math.min(1, f.y / (h * 0.35));
				ctx.fillStyle = f.r > 1.7 ? '#ffe3a0' : '#f0a94a';
				ctx.beginPath(); ctx.arc(f.x + Math.sin(f.p) * f.s, f.y, f.r, 0, 6.283); ctx.fill();
			});
			frame = seen ? requestAnimationFrame(draw) : 0;
		}
		size();
		window.addEventListener('resize', size);
		if (window.IntersectionObserver) {
			new IntersectionObserver(function (e) {
				seen = e[e.length - 1].isIntersecting;
				if (seen && !frame) { last = 0; frame = requestAnimationFrame(draw); }
			}).observe(banner);
		} else { frame = requestAnimationFrame(draw); }
	}

	function dress() { helms(); levels(); colours(); }
	function start() {
		var posts = doc.getElementById('posts');
		dress(); profile(); menu(); slides(); sparks();
		editors(); window.addEventListener('load', editors);
		/* the editor is put next to its text box a moment after the page is ready */
		if (window.MutationObserver) { each(doc.querySelectorAll('textarea'), function (t) { new MutationObserver(editors).observe(t.parentNode, { childList: true }); }); }
		/* a quick reply or a quick edit lands on the page without a reload */
		if (posts && window.MutationObserver) { new MutationObserver(dress).observe(posts, { childList: true, subtree: true }); }
	}
	if (doc.readyState !== 'loading') { start(); } else { doc.addEventListener('DOMContentLoaded', start); }
})();
