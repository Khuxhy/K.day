use tauri::image::Image;

/// Renders a crisp 32x32 RGBA menu bar / tray icon with an optional progress ring.
pub fn render_tray_icon(done: usize, total: usize, show_progress: bool) -> Image<'static> {
    let size: u32 = 32;
    let mut rgba = vec![0u8; (size * size * 4) as usize];

    let cx = (size as f32) / 2.0 - 0.5;
    let cy = (size as f32) / 2.0 - 0.5;
    let outer_r = 12.5_f32;
    let inner_r = 8.8_f32;

    let ratio = if !show_progress || total == 0 {
        0.0
    } else {
        (done as f32 / total as f32).clamp(0.0, 1.0)
    };

    for y in 0..size {
        for x in 0..size {
            let dx = x as f32 - cx;
            let dy = y as f32 - cy;
            let dist = (dx * dx + dy * dy).sqrt();
            let idx = ((y * size + x) * 4) as usize;

            // Progress ring
            if dist >= inner_r && dist <= outer_r {
                let mut angle = dy.atan2(dx) + std::f32::consts::FRAC_PI_2;
                if angle < 0.0 {
                    angle += std::f32::consts::TAU;
                }
                let norm = angle / std::f32::consts::TAU;
                let filled = show_progress && total > 0 && norm <= ratio;

                if filled {
                    // Crisp bright arc (green when 100%, soft blue-white otherwise)
                    if done >= total {
                        rgba[idx] = 74;
                        rgba[idx + 1] = 222;
                        rgba[idx + 2] = 128;
                        rgba[idx + 3] = 255;
                    } else {
                        rgba[idx] = 124;
                        rgba[idx + 1] = 156;
                        rgba[idx + 2] = 255;
                        rgba[idx + 3] = 255;
                    }
                } else {
                    // Subtle neutral ring track
                    rgba[idx] = 235;
                    rgba[idx + 1] = 235;
                    rgba[idx + 2] = 240;
                    rgba[idx + 3] = if show_progress && total > 0 { 115 } else { 225 };
                }
            } else if dist <= 4.2 {
                // Center "dot" (k.day signature!)
                rgba[idx] = 240;
                rgba[idx + 1] = 242;
                rgba[idx + 2] = 248;
                rgba[idx + 3] = 245;
            }
        }
    }

    Image::new_owned(rgba, size, size)
}
