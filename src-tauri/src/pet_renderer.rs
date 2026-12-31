//! Pure-Rust **64 × 64 = 4,096-cell BGRA pixel-buffer** animated mascot renderer for Bagira.
//!
//! Architecture (matching Muelle's `BgraBuffer` model, zero new image files, zero extra crates):
//! 1. Embeds the crisp hand-crafted `public/bagira/pixel/*.png` sprites via `include_bytes!`.
//! 2. Decodes them once via Tauri's already-enabled `image-png` decoder into exact `64 × 64`
//!    (4,096-cell) `BgraBuffer`s using exact point sampling (zero blur).
//! 3. Mutates real BGRA pixels frame-by-frame (`frame: 0..4`) in pure Rust for smooth,
//!    authentic pixel-art animations across all 15 poses (laptop glow, pulsing mic LED + waves,
//!    popcorn hop, golden bolt crackle, blinking low-battery bar, glasses glint sweep, rising
//!    `zZ`, water bubbles, fish treat, celebration stars & heart).

use serde::Serialize;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use tauri::image::Image;

pub const GRID_W: usize = 64;
pub const GRID_H: usize = 64;
pub const GRID_CELLS: usize = GRID_W * GRID_H; // 4,096 cells

/// Raw BGRA pixel buffer matching Muelle's `IconImage { width, height, bgra }`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BgraBuffer {
    pub width: u32,
    pub height: u32,
    pub bgra: Vec<u8>,
}

impl BgraBuffer {
    pub fn new(width: u32, height: u32) -> Self {
        Self {
            width,
            height,
            bgra: vec![0u8; (width * height * 4) as usize],
        }
    }

    #[inline]
    pub fn get_pixel(&self, x: usize, y: usize) -> Option<[u8; 4]> {
        if x >= self.width as usize || y >= self.height as usize {
            return None;
        }
        let idx = (y * self.width as usize + x) * 4;
        // Return [R, G, B, A]
        Some([
            self.bgra[idx + 2],
            self.bgra[idx + 1],
            self.bgra[idx],
            self.bgra[idx + 3],
        ])
    }

    #[inline]
    pub fn set_pixel(&mut self, x: usize, y: usize, r: u8, g: u8, b: u8, a: u8) {
        if x >= self.width as usize || y >= self.height as usize {
            return;
        }
        let idx = (y * self.width as usize + x) * 4;
        self.bgra[idx] = b;
        self.bgra[idx + 1] = g;
        self.bgra[idx + 2] = r;
        self.bgra[idx + 3] = a;
    }

    #[inline]
    pub fn set_if_empty(&mut self, x: isize, y: isize, r: u8, g: u8, b: u8, a: u8) {
        if x < 0 || y < 0 || x >= self.width as isize || y >= self.height as isize {
            return;
        }
        if let Some([_, _, _, cur_a]) = self.get_pixel(x as usize, y as usize) {
            if cur_a < 10 {
                self.set_pixel(x as usize, y as usize, r, g, b, a);
            }
        }
    }

    /// Shift the entire buffer by `(dx, dy)` pixels into a new buffer of the same size.
    pub fn shifted(&self, dx: isize, dy: isize) -> Self {
        let mut out = Self::new(self.width, self.height);
        for y in 0..self.height as isize {
            for x in 0..self.width as isize {
                let sx = x - dx;
                let sy = y - dy;
                if sx >= 0 && sy >= 0 && sx < self.width as isize && sy < self.height as isize {
                    if let Some([r, g, b, a]) = self.get_pixel(sx as usize, sy as usize) {
                        if a > 0 {
                            out.set_pixel(x as usize, y as usize, r, g, b, a);
                        }
                    }
                }
            }
        }
        out
    }

    /// Integer nearest-neighbor scale up for razor-sharp pixel art.
    pub fn scaled(&self, scale: u32) -> Self {
        let s = scale.max(1);
        if s == 1 {
            return self.clone();
        }
        let nw = self.width * s;
        let nh = self.height * s;
        let mut out = Self::new(nw, nh);
        for y in 0..self.height as usize {
            for x in 0..self.width as usize {
                let src_idx = (y * self.width as usize + x) * 4;
                let b = self.bgra[src_idx];
                let g = self.bgra[src_idx + 1];
                let r = self.bgra[src_idx + 2];
                let a = self.bgra[src_idx + 3];
                if a == 0 {
                    continue;
                }
                let bx = (x as u32 * s) as usize;
                let by = (y as u32 * s) as usize;
                for dy in 0..s as usize {
                    let row_off = (by + dy) * nw as usize;
                    for dx in 0..s as usize {
                        let di = (row_off + bx + dx) * 4;
                        out.bgra[di] = b;
                        out.bgra[di + 1] = g;
                        out.bgra[di + 2] = r;
                        out.bgra[di + 3] = a;
                    }
                }
            }
        }
        out
    }

    /// Converts internal BGRA bytes to RGBA bytes for cross-platform WebView canvas display.
    pub fn to_rgba(&self) -> Vec<u8> {
        let mut out = vec![0u8; self.bgra.len()];
        for (src, dst) in self.bgra.chunks_exact(4).zip(out.chunks_exact_mut(4)) {
            dst[0] = src[2]; // R
            dst[1] = src[1]; // G
            dst[2] = src[0]; // B
            dst[3] = src[3]; // A
        }
        out
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderedPetFrame {
    pub width: u32,
    pub height: u32,
    pub grid_cells: usize,
    pub rgba: Vec<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Pose {
    Sit,
    Loaf,
    Sleep,
    Watch,
    Coding,
    Meeting,
    Entertainment,
    Charge,
    LowBat,
    Glasses,
    Drink,
    Snack,
    Celebrate,
    Jump,
    Stretch,
}

impl Pose {
    pub fn from_str(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "loaf" => Self::Loaf,
            "sleep" => Self::Sleep,
            "watch" => Self::Watch,
            "coding" => Self::Coding,
            "meeting" => Self::Meeting,
            "entertainment" => Self::Entertainment,
            "charge" => Self::Charge,
            "lowbat" => Self::LowBat,
            "glasses" => Self::Glasses,
            "drink" => Self::Drink,
            "snack" => Self::Snack,
            "celebrate" => Self::Celebrate,
            "jump" => Self::Jump,
            "stretch" => Self::Stretch,
            _ => Self::Sit,
        }
    }

    fn base_png_bytes(self) -> &'static [u8] {
        match self {
            Self::Sit | Self::Watch | Self::Drink | Self::Snack => {
                include_bytes!("../../public/bagira/pixel/sit.png")
            }
            Self::Loaf => include_bytes!("../../public/bagira/pixel/loaf.png"),
            Self::Sleep => include_bytes!("../../public/bagira/pixel/sleep.png"),
            Self::Coding => include_bytes!("../../public/bagira/pixel/coding.png"),
            Self::Meeting => include_bytes!("../../public/bagira/pixel/meeting.png"),
            Self::Entertainment => include_bytes!("../../public/bagira/pixel/entertainment.png"),
            Self::Charge => include_bytes!("../../public/bagira/pixel/charge.png"),
            Self::LowBat => include_bytes!("../../public/bagira/pixel/lowbat.png"),
            Self::Glasses => include_bytes!("../../public/bagira/pixel/glasses.png"),
            Self::Celebrate | Self::Jump => include_bytes!("../../public/bagira/pixel/jump.png"),
            Self::Stretch => include_bytes!("../../public/bagira/pixel/stretch.png"),
        }
    }
}

fn base_cache() -> &'static Mutex<HashMap<&'static str, BgraBuffer>> {
    static CACHE: OnceLock<Mutex<HashMap<&'static str, BgraBuffer>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn cache_key(pose: Pose) -> &'static str {
    match pose {
        Pose::Sit | Pose::Watch | Pose::Drink | Pose::Snack => "sit",
        Pose::Loaf => "loaf",
        Pose::Sleep => "sleep",
        Pose::Coding => "coding",
        Pose::Meeting => "meeting",
        Pose::Entertainment => "entertainment",
        Pose::Charge => "charge",
        Pose::LowBat => "lowbat",
        Pose::Glasses => "glasses",
        Pose::Celebrate | Pose::Jump => "jump",
        Pose::Stretch => "stretch",
    }
}

/// Decodes an embedded PNG once and point-samples it cleanly to exact `64 × 64` (4,096 cells).
fn decode_base_64(pose: Pose) -> BgraBuffer {
    let key = cache_key(pose);
    if let Ok(guard) = base_cache().lock() {
        if let Some(cached) = guard.get(key) {
            return cached.clone();
        }
    }

    let mut buf = BgraBuffer::new(GRID_W as u32, GRID_H as u32);
    if let Ok(img) = Image::from_bytes(pose.base_png_bytes()) {
        let sw = img.width() as usize;
        let sh = img.height() as usize;
        let rgba = img.rgba();
        if sw > 0 && sh > 0 {
            for gy in 0..GRID_H {
                let sy = (gy * sh + sh / 2) / GRID_H;
                let sy = sy.min(sh - 1);
                for gx in 0..GRID_W {
                    let sx = (gx * sw + sw / 2) / GRID_W;
                    let sx = sx.min(sw - 1);
                    let idx = (sy * sw + sx) * 4;
                    let a = rgba[idx + 3];
                    if a >= 120 {
                        buf.set_pixel(gx, gy, rgba[idx], rgba[idx + 1], rgba[idx + 2], 255);
                    }
                }
            }
        }
    }

    if let Ok(mut guard) = base_cache().lock() {
        guard.insert(key, buf.clone());
    }
    buf
}

fn stamp_rgba(buf: &mut BgraBuffer, ox: isize, oy: isize, rows: &[&str], force: bool) {
    for (dy, row) in rows.iter().enumerate() {
        for (dx, ch) in row.bytes().enumerate() {
            let color = match ch {
                b'k' => [30, 22, 20],
                b'w' => [255, 252, 244],
                b'z' => [206, 218, 236],
                b'Z' => [156, 174, 204],
                b'u' => [72, 190, 250],
                b'U' => [26, 130, 200],
                b'a' => [186, 234, 255],
                b'g' => [96, 240, 152],
                b'y' => [255, 214, 72],
                b'Y' => [255, 246, 180],
                b'o' => [252, 148, 58],
                b'O' => [226, 98, 26],
                b'p' => [246, 128, 156],
                b't' => [208, 156, 255],
                _ => continue,
            };
            let px = ox + dx as isize;
            let py = oy + dy as isize;
            if force {
                if px >= 0 && py >= 0 {
                    buf.set_pixel(px as usize, py as usize, color[0], color[1], color[2], 255);
                }
            } else {
                buf.set_if_empty(px, py, color[0], color[1], color[2], 255);
            }
        }
    }
}

fn draw_sparkle(buf: &mut BgraBuffer, cx: isize, cy: isize, ch: char, big: bool) {
    if big {
        let rows = if ch == 'y' {
            [".y.", "ywy", ".y."]
        } else if ch == 'g' {
            [".g.", "gwg", ".g."]
        } else if ch == 't' {
            [".t.", "twt", ".t."]
        } else {
            [".a.", "awa", ".a."]
        };
        stamp_rgba(buf, cx - 1, cy - 1, &rows, false);
    } else {
        let [r, g, b] = match ch {
            'y' => [255, 224, 96],
            'g' => [110, 245, 165],
            't' => [210, 165, 255],
            _ => [186, 234, 255],
        };
        buf.set_if_empty(cx, cy, r, g, b, 255);
    }
}

/// Renders one `64 × 64` (4,096-cell) animated frame into a pure-Rust `BgraBuffer`,
/// scaled up cleanly by `scale` (`1..=4`). `frame` wraps cleanly mod 4.
pub fn render_pet_bgra(pose: Pose, frame: u8, scale: u32) -> BgraBuffer {
    let f = frame % 4;
    let base = decode_base_64(pose);

    let mut buf = match pose {
        Pose::Sit => {
            let b = base.shifted(0, if f == 2 { -1 } else { 0 });
            b
        }
        Pose::Loaf => base.shifted(0, if f == 2 { -1 } else { 0 }),
        Pose::Sleep => {
            let mut b = base.shifted(0, if f >= 2 { 1 } else { 0 });
            match f {
                0 => stamp_rgba(&mut b, 46, 22, &["zzz", ".z.", "zzz"], false),
                1 => stamp_rgba(&mut b, 48, 17, &["zzz", ".z.", "zzz"], false),
                2 => stamp_rgba(&mut b, 49, 12, &["zzzz", "..z.", ".z..", "zzzz"], false),
                _ => stamp_rgba(&mut b, 51, 7, &["ZZZZ", "..Z.", ".Z..", "ZZZZ"], false),
            }
            b
        }
        Pose::Watch => {
            let mut b = base.shifted(0, if f % 2 == 1 { -1 } else { 0 });
            if f == 1 || f == 2 {
                stamp_rgba(&mut b, 49, 10, &["yy", "yy", "..", "yy"], false);
            } else {
                draw_sparkle(&mut b, 50, 12, 'y', false);
            }
            b
        }
        Pose::Coding => {
            // Subtle typing rhythm + glowing laptop screen shimmer + floating code sparkles
            let mut b = base.shifted(0, if f == 1 || f == 3 { -1 } else { 0 });
            if f == 1 || f == 2 {
                for y in 39..55 {
                    for x in 38..53 {
                        if let Some([r, g, bl, a]) = b.get_pixel(x, y) {
                            if a > 200 && bl > r.saturating_add(15) && bl > 100 {
                                let boost = if f == 1 { 52 } else { 28 };
                                b.set_pixel(
                                    x,
                                    y,
                                    r.saturating_add(boost / 2),
                                    g.saturating_add(boost),
                                    bl.saturating_add(boost / 2),
                                    255,
                                );
                            }
                        }
                    }
                }
                // Live green cursor dot on screen
                b.set_pixel(44, 46, 120, 252, 175, 255);
                b.set_pixel(45, 46, 120, 252, 175, 255);
            }
            match f {
                1 => draw_sparkle(&mut b, 47, 35, 'g', false),
                2 => draw_sparkle(&mut b, 48, 33, 'a', true),
                3 => draw_sparkle(&mut b, 49, 31, 'g', false),
                _ => {}
            }
            b
        }
        Pose::Meeting => {
            // Pulsing live green mic LED + animated expanding soundwave arcs!
            let mut b = base.shifted(0, if f == 2 { -1 } else { 0 });
            if f == 1 || f == 2 {
                for y in 26..35 {
                    for x in 24..43 {
                        if let Some([r, g, _bl, a]) = b.get_pixel(x, y) {
                            if a > 200 && g > r.saturating_add(25) && g > 120 {
                                let col = if f == 1 {
                                    [160, 255, 195]
                                } else {
                                    [96, 240, 150]
                                };
                                b.set_pixel(x, y, col[0], col[1], col[2], 255);
                            }
                        }
                    }
                }
            }
            match f {
                1 => stamp_rgba(&mut b, 47, 17, &[".u", "..u", "..u", ".u"], false),
                2 => {
                    stamp_rgba(&mut b, 47, 17, &[".u", "..u", "..u", ".u"], false);
                    stamp_rgba(&mut b, 50, 15, &[".a", "..a", "..a", "..a", ".a"], false);
                }
                3 => stamp_rgba(&mut b, 51, 15, &[".u", "..u", "..u", "..u", ".u"], false),
                _ => {}
            }
            b
        }
        Pose::Entertainment => {
            // Warm movie-glow popcorn shimmer + hopping golden puff + purple sparkle!
            let mut b = base.clone();
            if f == 1 || f == 2 {
                for y in 36..58 {
                    for x in 46..63 {
                        if let Some([r, g, bl, a]) = b.get_pixel(x, y) {
                            if a > 200 && r > 180 && g > 155 && bl < 175 {
                                b.set_pixel(
                                    x,
                                    y,
                                    r.saturating_add(26),
                                    g.saturating_add(28),
                                    bl.saturating_add(16),
                                    255,
                                );
                            }
                        }
                    }
                }
            }
            match f {
                1 => {
                    stamp_rgba(&mut b, 51, 36, &["YY", "yY"], false);
                    draw_sparkle(&mut b, 14, 18, 't', false);
                }
                2 => {
                    stamp_rgba(&mut b, 52, 33, &["wY", "Yy"], false);
                    draw_sparkle(&mut b, 14, 18, 't', true);
                }
                3 => {
                    stamp_rgba(&mut b, 53, 36, &["yY"], false);
                    draw_sparkle(&mut b, 16, 16, 'y', false);
                }
                _ => {}
            }
            b
        }
        Pose::Charge => {
            // Bright pulsing golden bolt + crackling sparkles + energetic bounce!
            let mut b = base.shifted(0, if f == 1 || f == 3 { -1 } else { 0 });
            if f == 1 || f == 2 {
                for y in 5..27 {
                    for x in 44..62 {
                        if let Some([r, g, bl, a]) = b.get_pixel(x, y) {
                            if a > 180 && r > 150 && g > 120 && bl < 130 {
                                let col = if f == 1 {
                                    [255, 252, 195]
                                } else {
                                    [255, 232, 110]
                                };
                                b.set_pixel(x, y, col[0], col[1], col[2], 255);
                            }
                        }
                    }
                }
            }
            match f {
                1 => {
                    draw_sparkle(&mut b, 45, 9, 'y', false);
                    draw_sparkle(&mut b, 58, 17, 'y', false);
                }
                2 => {
                    draw_sparkle(&mut b, 44, 16, 'y', true);
                    draw_sparkle(&mut b, 59, 9, 'y', false);
                }
                3 => draw_sparkle(&mut b, 57, 22, 'y', false),
                _ => {}
            }
            b
        }
        Pose::LowBat => {
            // Blinking red low-battery cell + heavy drowsy dip!
            let mut b = base.shifted(0, if f >= 2 { 1 } else { 0 });
            if f == 2 || f == 3 {
                for y in 15..25 {
                    for x in 34..43 {
                        if let Some([r, g, _bl, a]) = b.get_pixel(x, y) {
                            if a > 200 && r > g.saturating_add(45) && r > 120 {
                                b.set_pixel(x, y, 48, 36, 38, 255);
                            }
                        }
                    }
                }
            }
            b
        }
        Pose::Glasses => {
            // Smooth diagonal white glint sweeping across the blue-light lenses!
            let mut b = base.shifted(0, if f == 2 { -1 } else { 0 });
            let band = (f as i32) * 5;
            for y in 15..26 {
                for x in 15..43 {
                    if let Some([r, g, bl, a]) = b.get_pixel(x, y) {
                        if a > 200 && bl > r.saturating_add(15) && g > r.saturating_add(10) && bl > 130 {
                            let diag = (x as i32 + y as i32) % 18;
                            if diag == band || diag == band + 1 {
                                b.set_pixel(x, y, 240, 252, 255, 255);
                            }
                        }
                    }
                }
            }
            b
        }
        Pose::Drink => {
            // Crisp original sit.png + animated sky-blue pixel water glass + rising bubbles!
            let mut b = base.shifted(0, if f == 2 { -1 } else { 0 });
            let gy = if f == 1 || f == 2 { 39 } else { 40 };
            stamp_rgba(
                &mut b,
                25,
                gy,
                &[
                    ".kkkkkkkkkkk.",
                    "kkaaaaaaaaakk",
                    "kkuuuuuuuuukk",
                    "kkuauuuuuuukk",
                    "kkuuuuuauuukk",
                    "kkUUuuuuUUUkk",
                    "kkUUUUUUUUUkk",
                    ".kkkkkkkkkkk.",
                ],
                true,
            );
            match f {
                1 => draw_sparkle(&mut b, 31, gy - 3, 'a', false),
                2 => draw_sparkle(&mut b, 33, gy - 5, 'a', true),
                3 => draw_sparkle(&mut b, 29, gy - 7, 'a', false),
                _ => {}
            }
            b
        }
        Pose::Snack => {
            // Crisp original sit.png + bobbing orange pixel fish treat + pink heart!
            let mut b = base.shifted(0, if f == 1 || f == 3 { -1 } else { 0 });
            let fy = if f == 1 || f == 2 { 39 } else { 41 };
            stamp_rgba(
                &mut b,
                22,
                fy,
                &[
                    "...oooooo....OO.",
                    ".oookwoooo..OOO.",
                    "ooooooooooooOOOO",
                    "ooooooooooooOOOO",
                    ".ooooooooo..OOO.",
                    "...oooooo....OO.",
                ],
                true,
            );
            match f {
                1 => stamp_rgba(&mut b, 29, 4, &[".p.p.", "ppppp", ".ppp.", "..p.."], false),
                2 => stamp_rgba(&mut b, 29, 2, &[".p.p.", "ppppp", ".ppp.", "..p.."], false),
                3 => draw_sparkle(&mut b, 48, 12, 'y', false),
                _ => {}
            }
            b
        }
        Pose::Celebrate => {
            // Joyful leaping bounce + twinkling gold/green stars + floating pink heart!
            let dy = match f {
                1 => -3,
                2 => -5,
                3 => -2,
                _ => 0,
            };
            let mut b = base.shifted(0, dy);
            match f {
                0 => {
                    draw_sparkle(&mut b, 10, 14, 'y', true);
                    draw_sparkle(&mut b, 53, 18, 'g', false);
                }
                1 => {
                    draw_sparkle(&mut b, 10, 12, 'y', false);
                    draw_sparkle(&mut b, 53, 14, 'g', true);
                    stamp_rgba(&mut b, 29, 5, &[".p.p.", "ppppp", ".ppp.", "..p.."], false);
                }
                2 => {
                    draw_sparkle(&mut b, 8, 16, 't', true);
                    draw_sparkle(&mut b, 55, 11, 'y', true);
                    stamp_rgba(&mut b, 29, 2, &[".p.p.", "ppppp", ".ppp.", "..p.."], false);
                }
                _ => {
                    draw_sparkle(&mut b, 12, 10, 'g', true);
                    draw_sparkle(&mut b, 52, 18, 't', false);
                }
            }
            b
        }
        Pose::Jump => {
            let dy = match f {
                1 => -3,
                2 => -5,
                3 => -2,
                _ => 0,
            };
            let mut b = base.shifted(0, dy);
            if f == 1 || f == 2 {
                draw_sparkle(&mut b, 53, 14, 'y', f == 2);
            }
            b
        }
        Pose::Stretch => {
            let mut b = base.shifted(if f == 2 { 1 } else { 0 }, 0);
            if f == 1 || f == 2 {
                draw_sparkle(&mut b, 14, 18, 'y', f == 2);
            }
            b
        }
    };

    if scale > 1 {
        buf = buf.scaled(scale);
    }
    buf
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_is_4096_cells() {
        assert_eq!(GRID_W, 64);
        assert_eq!(GRID_H, 64);
        assert_eq!(GRID_CELLS, 4096);
    }

    #[test]
    fn bgra_buffer_renders_all_15_poses_with_real_4_frame_animation() {
        let poses = [
            "sit",
            "loaf",
            "sleep",
            "watch",
            "coding",
            "meeting",
            "entertainment",
            "charge",
            "lowbat",
            "glasses",
            "drink",
            "snack",
            "celebrate",
            "jump",
            "stretch",
        ];
        for name in poses {
            let f0 = render_pet_bgra(Pose::from_str(name), 0, 1);
            let f1 = render_pet_bgra(Pose::from_str(name), 1, 1);
            let f2 = render_pet_bgra(Pose::from_str(name), 2, 1);
            assert_eq!(f0.width, 64);
            assert_eq!(f0.height, 64);
            assert_eq!(f0.bgra.len(), 64 * 64 * 4);
            assert!(
                f0.bgra.iter().any(|&v| v > 0),
                "{name} frame 0 should draw non-empty pixels"
            );
            assert!(
                f0.bgra != f1.bgra || f0.bgra != f2.bgra,
                "{name} should animate across frames"
            );
        }
    }

    #[test]
    fn bgra_to_rgba_swaps_red_and_blue_channels() {
        let mut buf = BgraBuffer::new(1, 1);
        buf.set_pixel(0, 0, 10, 20, 30, 255);
        assert_eq!(buf.bgra, vec![30, 20, 10, 255]);
        assert_eq!(buf.to_rgba(), vec![10, 20, 30, 255]);
    }
}
