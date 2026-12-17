// All icons of the app in one place. Each button refers to one of these by name
// (data-icon="…" in the HTML, or `icon:` in ANALYSIS_TOOLS). Replace an SVG here to change it everywhere.
'use strict';

const Icons = {
  // Main buttons & menus
  icon_open_image:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M3 17l5-5 4 4 3-3 6 6"/></svg>',
  icon_delete:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  icon_done:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>',
  icon_save:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h10l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M8 3v5h7V3M7 21v-7h10v7"/></svg>',
  icon_save_as:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10v6M9 13l3 3 3-3"/></svg>',
  icon_save_selection: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M12 8v7M9 12l3 3 3-3"/></svg>',
  icon_copy:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/></svg>',
  // Drawing tools (bottom bar)
  icon_hand:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7-2.6 0-4.1-1.1-5.6-3.6L4 13.6a1.5 1.5 0 0 1 2.5-1.6L8 14"/></svg>',
  icon_select:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3l14 8-6 1.5L10 19z"/></svg>',
  icon_rect:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="5.5" width="17" height="13" rx="1"/></svg>',
  icon_arrow:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L20 4M11 4h9v9"/></svg>',
  icon_ellipse:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="7"/></svg>',
  icon_polygon:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 9l7-5 7 6-2.5 9H7.5z"/><circle cx="5" cy="9" r="1.6" fill="currentColor"/></svg>',
  icon_freehand:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-7 5-10 7-7s1 8 4 7 4-8 7-10"/></svg>',
  // View bar (top centre)
  icon_help:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 4"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/></svg>',
  icon_zoom_out:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  icon_zoom_in:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14M12 5v14"/></svg>',
  icon_fit_window:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  icon_zoom_100:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8l2-1.5V17M16 8l2-1.5V17"/><circle cx="12" cy="10" r=".6" fill="currentColor"/><circle cx="12" cy="14.5" r=".6" fill="currentColor"/></svg>',
  icon_invert:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/></svg>',
  // Analysis tools (right edge)
  icon_flip_h:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2v20" stroke-dasharray="2 2"/><path d="M9 6L3 18h6z"/><path d="M15 6l6 12h-6z" fill="currentColor"/></svg>',
  icon_grayscale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="6" height="16" fill="currentColor" fill-opacity=".95" stroke="none"/><rect x="9" y="4" width="6" height="16" fill="currentColor" fill-opacity=".5" stroke="none"/><rect x="15" y="4" width="6" height="16" fill="currentColor" fill-opacity=".15" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="1"/></svg>',
  icon_highpass:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13h4l2-8 3 15 3-11 2 4h6"/></svg>',
  icon_edges:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 19l6-12 4 6 3-4 5 10z" stroke-dasharray="3 1.6"/></svg>',
  icon_ela:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M12 2v20"/><path d="M15 9h3M15 12h3M15 15h3"/><path d="M6 9l3 6" /></svg>',
  icon_pipette:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M19.3 4.7a2.4 2.4 0 0 0-3.4 0L13.5 7.1l-1-1-1.6 1.6 1 1L5 15.6V19h3.4l6.9-6.9 1 1 1.6-1.6-1-1 2.4-2.4a2.4 2.4 0 0 0 0-3.4z"/></svg>',
  // Notes
  icon_snippets:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h12M4 12h12M4 18h8"/><path d="M19 15v6M16 18h6"/></svg>',
  icon_grip:        '<svg viewBox="0 0 9 16" fill="currentColor"><circle cx="2" cy="3" r="1.5"/><circle cx="7" cy="3" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="7" cy="8" r="1.5"/><circle cx="2" cy="13" r="1.5"/><circle cx="7" cy="13" r="1.5"/></svg>',
};
// fill every <span class="icon" data-icon="…"> in the HTML with its icon
$$('.icon[data-icon]').forEach(element => {
  element.innerHTML = Icons[element.dataset.icon] || '';
});
