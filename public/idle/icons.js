'use strict';
/* 클럭 업! — 직접 그린 선 아이콘 (24×24, currentColor). 이모지 대신 쓴다. */
(function (root) {
  const P = {
    calc: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><rect x="8" y="5.5" width="8" height="4" rx=".5"/><g class="f"><circle cx="9" cy="13" r="1"/><circle cx="12" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><circle cx="9" cy="17" r="1"/><circle cx="12" cy="17" r="1"/><circle cx="15" cy="17" r="1"/></g>',
    mcu: '<rect x="3" y="7" width="18" height="12" rx="1.5"/><rect x="9.5" y="10" width="5" height="6" rx=".5"/><path d="M6 7V4M9 7V4M12 7V4M15 7V4M18 7V4M1 11.5h2M1 14.5h2"/>',
    pc: '<rect x="3" y="3.5" width="18" height="12" rx="1.5"/><rect x="6" y="6.5" width="12" height="6" rx=".5"/><path d="M12 15.5v3M8 20.5h8"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 6V3M12 6V3M15 6V3M9 21v-3M12 21v-3M15 21v-3M6 9H3M6 12H3M6 15H3M21 9h-3M21 12h-3M21 15h-3"/>',
    gpu: '<rect x="2" y="6" width="20" height="11" rx="1.5"/><circle cx="8" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="3"/><path d="M6 17v2.5h9V17M8 11.5h.01M16 11.5h.01"/>',
    server: '<rect x="5" y="2.5" width="14" height="19" rx="1.5"/><path d="M5 9h14M5 15h14M12 5.8h4M12 12h4M12 18.2h4"/><g class="f"><circle cx="8" cy="5.8" r="1"/><circle cx="8" cy="12" r="1"/><circle cx="8" cy="18.2" r="1"/></g>',
    dc: '<path d="M2 21h20M4 21V10l5-3v14M9 21V4h11v17"/><path d="M12 7.5h2M16 7.5h1.5M12 11h2M16 11h1.5M12 14.5h2M16 14.5h1.5M6.5 13v.01M6.5 16.5v.01"/>',
    super: '<rect x="2.5" y="4" width="5" height="16" rx="1"/><rect x="9.5" y="4" width="5" height="16" rx="1"/><rect x="16.5" y="4" width="5" height="16" rx="1"/><path d="M4 8h2M11 8h2M18 8h2M4 11h2M11 11h2M18 11h2"/><path d="M1.5 21.5h21"/>',
    atom: '<g class="f"><circle cx="12" cy="12" r="1.8"/></g><ellipse cx="12" cy="12" rx="9.5" ry="3.6"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(120 12 12)"/>',
    ai: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 5V2.5M15 5V2.5M9 21.5V19M15 21.5V19M5 9H2.5M5 15H2.5M21.5 9H19M21.5 15H19"/><text x="12" y="15" class="t">AI</text>',
    flame: '<path d="M12 2.5c.8 3.6 5.5 5.6 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.3 2.6-5.3.1 2 1 3.3 2.2 3.4-.3-3.2-.4-5.7.7-8.6z"/>',
    arch: '<path d="M12 3 3 8l9 5 9-5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    wafer: '<path d="M10.5 3.1A9 9 0 1 0 13.5 3.1"/><path d="M10.5 3.1h3"/><path d="M6.5 8.5h11M5 12h14M6.5 15.5h11M9 5.5v13M12 5v14M15 5.5v13"/>',
    sing: '<path d="M12 12a1.5 1.5 0 1 1 1.5 1.5 3.5 3.5 0 1 1 -3.5-3.5 5.5 5.5 0 1 1 -5.5 5.5"/><path d="M12 12a1.5 1.5 0 1 0-1.5-1.5 3.5 3.5 0 1 0 3.5 3.5 5.5 5.5 0 1 0 5.5-5.5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.5v5"/>',
    robot: '<rect x="4.5" y="8" width="15" height="11" rx="2.5"/><path d="M12 8V5M2.5 12.5v3M21.5 12.5v3M9.5 16h5"/><g class="f"><circle cx="12" cy="4" r="1.3"/><circle cx="9" cy="12.5" r="1.3"/><circle cx="15" cy="12.5" r="1.3"/></g>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    trophy: '<path d="M7.5 3.5h9V9a4.5 4.5 0 0 1-9 0V3.5zM7.5 5.5H4.5a3 3 0 0 0 3 4.5M16.5 5.5h3a3 3 0 0 1-3 4.5M12 13.5v3.5M8 21h8M9.5 17h5v4h-5z"/>',
    cart: '<path d="M2.5 4h2.5l2.4 11h10.4l2-8H6.3"/><g class="f"><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/></g>',
    chart: '<path d="M3 3v18h18M6.5 15l4-5 3.5 3 6-7.5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><g class="f"><circle cx="12" cy="12" r="1.6"/></g>',
    lock: '<rect x="5.5" y="11" width="13" height="9.5" rx="1.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5"/>',
    thermo: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><g class="f"><circle cx="12" cy="17.5" r="1.8"/></g><path d="M12 15.5V9"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M10 2.5h4M12 2.5V6"/>',
    save: '<path d="M4.5 3.5h12l3 3v14h-15z"/><path d="M8 3.5v5h7v-5M7.5 20.5v-6h9v6"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    wind: '<path d="M3 8h10.5a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h6"/>',
    rainbow: '<path d="M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0"/>',
    ice: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
    factory: '<path d="M2.5 21V11l5 3v-3l5 3v-3l5 3V4h4v17zM2.5 21h19"/><path d="M6 17.5h2M11 17.5h2M16 17.5h2"/>',
    load: '<path d="M4 14v5.5h16V14M12 15V3.5M7.5 8 12 3.5 16.5 8"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
  };
  const ico = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;
  root.Icons = { P, ico };
})(window);
