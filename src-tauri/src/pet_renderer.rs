//! Pure-Rust BGRA pixel-buffer mascot renderer for Bagira (inspired by Muelle's `apps/dock/src/mascot/art.rs`).
//!
//! Grid dimensions: 36 × 28 = **1,008 grid cells** (exceeding 700+ cells) with zero PNG assets.
//! Warm charcoal-espresso palette, fluffy Persian silhouettes, true side views (loaf, sleep,
//! coding, entertainment, lowbat, jump, stretch), and real 2-frame procedural animation.

use serde::Serialize;

pub const GRID_W: usize = 36;
pub const GRID_H: usize = 28;
pub const GRID_CELLS: usize = GRID_W * GRID_H; // 1,008 cells (> 700)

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
    pub fn set_pixel(&mut self, x: u32, y: u32, r: u8, g: u8, b: u8, a: u8) {
        if x >= self.width || y >= self.height {
            return;
        }
        let idx = ((y * self.width + x) * 4) as usize;
        self.bgra[idx] = b;
        self.bgra[idx + 1] = g;
        self.bgra[idx + 2] = r;
        self.bgra[idx + 3] = a;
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

    /// Paints an integer `scale × scale` crisp pixel-art buffer from a `GRID_W × GRID_H` cell grid.
    pub fn from_grid(grid: &[[u8; GRID_W]; GRID_H], scale: u32) -> Self {
        let cell = scale.max(1);
        let width = (GRID_W as u32) * cell;
        let height = (GRID_H as u32) * cell;
        let mut buf = Self::new(width, height);
        for (gy, row) in grid.iter().enumerate() {
            for (gx, &ch) in row.iter().enumerate() {
                let Some([r, g, b]) = palette_rgb(ch) else {
                    continue;
                };
                let bx = (gx as u32) * cell;
                let by = (gy as u32) * cell;
                for dy in 0..cell {
                    for dx in 0..cell {
                        buf.set_pixel(bx + dx, by + dy, r, g, b, 255);
                    }
                }
            }
        }
        buf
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

/// Warm charcoal-espresso palette closely matched to the original `public/bagira/pixel/*.png` sprites!
#[inline]
fn palette_rgb(cell: u8) -> Option<[u8; 3]> {
    Some(match cell {
        // Warm espresso-charcoal Persian fur ramp (matches original PNGs!)
        b'k' => [34, 24, 22],    // Warm espresso outline
        b'd' => [44, 41, 40],    // Deep warm shadow fur
        b'b' => [56, 54, 52],    // Primary charcoal Persian fur
        b'm' => [72, 68, 65],    // Soft mid fluff highlight
        b'c' => [84, 78, 73],    // Cozy chest/cheek tuft
        b'h' => [122, 98, 86],   // Subtle warm sunlit fur rim
        b'n' => [138, 96, 80],   // Warm dusty-amber inner ear & nose (exact match to orig!)
        b'p' => [198, 130, 128], // Soft muted blush / heart
        b'M' => [186, 88, 90],   // Subtle happy open mouth

        // Warm amber Persian eyes (matched to original PNGs!)
        b'e' => [186, 128, 84],  // Warm honey-amber iris
        b'E' => [234, 174, 102], // Brighter amber iris gleam
        b'w' => [255, 248, 232], // Tiny warm white eye sparkle
        b'q' => [26, 22, 20],    // Crisp dark pupil / mouth

        // Crisp prop palette
        b'z' => [226, 232, 240], // Light silver / laptop / zZ
        b's' => [134, 146, 164], // Slate bezel / battery rim
        b'S' => [96, 108, 124],  // Deep slate laptop base
        b'u' => [68, 176, 238],  // Sky blue (headset, water, screen)
        b'U' => [36, 124, 184],  // Deep blue (headset cup, water shade)
        b'a' => [186, 228, 248], // Soft cyan (glasses lens, bubbles)
        b'g' => [82, 214, 132],  // Live green (mic LED, code cursor)
        b'r' => [226, 72, 72],   // Popcorn stripe / low battery
        b'y' => [246, 200, 62],  // Golden lightning / star / popcorn
        b'Y' => [255, 240, 164], // Pale butter glow
        b'o' => [238, 146, 68],  // Orange fish treat
        b'O' => [206, 104, 38],  // Fish shade
        b't' => [192, 138, 244], // Soft purple sparkle
        _ => return None,
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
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
}

#[inline]
fn empty_grid() -> [[u8; GRID_W]; GRID_H] {
    [[b'.'; GRID_W]; GRID_H]
}

fn fill_ellipse(
    grid: &mut [[u8; GRID_W]; GRID_H],
    cx: f32,
    cy: f32,
    rx: f32,
    ry: f32,
    ch: u8,
) {
    for y in 0..GRID_H {
        for x in 0..GRID_W {
            let dx = (x as f32 - cx) / rx;
            let dy = (y as f32 - cy) / ry;
            if dx * dx + dy * dy <= 1.0 {
                grid[y][x] = ch;
            }
        }
    }
}

fn fill_rect(
    grid: &mut [[u8; GRID_W]; GRID_H],
    x: isize,
    y: isize,
    w: isize,
    h: isize,
    ch: u8,
) {
    for yy in y..(y + h) {
        for xx in x..(x + w) {
            if xx >= 0 && yy >= 0 && (xx as usize) < GRID_W && (yy as usize) < GRID_H {
                grid[yy as usize][xx as usize] = ch;
            }
        }
    }
}

fn plot(grid: &mut [[u8; GRID_W]; GRID_H], x: isize, y: isize, ch: u8) {
    if x >= 0 && y >= 0 && (x as usize) < GRID_W && (y as usize) < GRID_H {
        grid[y as usize][x as usize] = ch;
    }
}

fn stamp(grid: &mut [[u8; GRID_W]; GRID_H], ox: isize, oy: isize, rows: &[&str]) {
    for (dy, row) in rows.iter().enumerate() {
        for (dx, b) in row.bytes().enumerate() {
            if b != b'.' && b != b' ' {
                plot(grid, ox + dx as isize, oy + dy as isize, b);
            }
        }
    }
}

/// Draws a crisp 1-pixel warm espresso outline (`k`) around all opaque silhouette cells.
fn apply_outline(grid: &mut [[u8; GRID_W]; GRID_H]) {
    let snap = *grid;
    for y in 0..GRID_H {
        for x in 0..GRID_W {
            if snap[y][x] != b'.' {
                continue;
            }
            let touches = (y > 0 && snap[y - 1][x] != b'.')
                || (y + 1 < GRID_H && snap[y + 1][x] != b'.')
                || (x > 0 && snap[y][x - 1] != b'.')
                || (x + 1 < GRID_W && snap[y][x + 1] != b'.');
            if touches {
                grid[y][x] = b'k';
            }
        }
    }
}

/// Front/3-quarter sitting Persian silhouette matching `public/bagira/pixel/sit.png`.
fn draw_front_cat(
    grid: &mut [[u8; GRID_W]; GRID_H],
    cx: isize,
    base_y: isize,
    tail_flick: bool,
    step_paw: bool,
) {
    // Plush curled tail tucked on the right hip
    let td = if tail_flick { -1 } else { 0 };
    fill_ellipse(grid, (cx + 8) as f32, (base_y - 3) as f32, 3.6, 2.5, b'd');
    fill_ellipse(grid, (cx + 10) as f32, (base_y - 6 + td) as f32, 2.4, 3.8, b'b');
    plot(grid, cx + 10, base_y - 9 + td, b'h');

    // Plump sitting pear-shaped Persian body
    fill_ellipse(grid, cx as f32, (base_y - 6) as f32, 8.6, 6.4, b'd');
    fill_ellipse(grid, cx as f32, (base_y - 6) as f32, 7.6, 5.4, b'b');
    fill_ellipse(grid, cx as f32, (base_y - 4) as f32, 4.6, 3.2, b'm');
    // Subtle belly shadow crease
    fill_rect(grid, cx - 1, base_y - 10, 2, 1, b'd');

    // Big fluffy round Persian head
    fill_ellipse(grid, cx as f32, (base_y - 14) as f32, 8.8, 6.2, b'b');
    fill_rect(grid, cx - 9, base_y - 14, 2, 3, b'b');
    fill_rect(grid, cx + 8, base_y - 14, 2, 3, b'b');
    // Soft cheek fluff & subtle warm crown rim (no harsh stripe!)
    fill_ellipse(grid, cx as f32, (base_y - 12) as f32, 6.2, 3.6, b'm');
    plot(grid, cx - 2, base_y - 20, b'h');
    plot(grid, cx + 2, base_y - 20, b'h');

    // Cute rounded Persian ears with warm dusty-amber insides
    stamp(grid, cx - 7, base_y - 22, &[".b..", "bnb.", "bnnm", "bnnb"]);
    stamp(grid, cx + 4, base_y - 22, &["..b.", ".bnb", "mnnb", "bnnb"]);

    // Little front paws
    let lp_y = if step_paw { base_y - 3 } else { base_y - 1 };
    fill_rect(grid, cx - 5, lp_y - 1, 3, 2, b'b');
    fill_rect(grid, cx + 3, base_y - 2, 3, 2, b'b');
    plot(grid, cx - 4, lp_y, b'd');
    plot(grid, cx + 4, base_y - 1, b'd');

    apply_outline(grid);
}

/// Cozy plump loaf silhouette matching `public/bagira/pixel/loaf.png` & `sleep.png`.
fn draw_loaf_cat(
    grid: &mut [[u8; GRID_W]; GRID_H],
    cx: isize,
    base_y: isize,
    sleep_curl: bool,
    tail_flick: bool,
) {
    // Soft tail tucked behind left/bottom
    let td = if tail_flick { 1 } else { 0 };
    fill_ellipse(grid, (cx - 9) as f32, (base_y - 3 + td) as f32, 3.5, 2.5, b'd');
    plot(grid, cx - 10, base_y - 5 + td, b'h');

    // Plump tall rounded body (matches original loaf.png height-to-width ratio!)
    let body_ry = if sleep_curl { 5.4 } else { 6.2 };
    fill_ellipse(grid, (cx - 2) as f32, base_y as f32 - body_ry, 9.2, body_ry, b'd');
    fill_ellipse(grid, (cx - 2) as f32, base_y as f32 - body_ry, 8.2, body_ry - 0.8, b'b');
    fill_ellipse(grid, (cx - 2) as f32, base_y as f32 - body_ry + 1.0, 6.0, body_ry * 0.55, b'm');
    // Subtle warm sunlit back dots (just like original PNGs!)
    plot(grid, cx - 5, base_y - (body_ry as isize * 2) + 1, b'h');
    plot(grid, cx - 2, base_y - (body_ry as isize * 2), b'h');

    // Plump tucked Persian head slightly right of center
    let hx = cx + 4;
    let hy = if sleep_curl { base_y - 7 } else { base_y - 10 };
    fill_ellipse(grid, hx as f32, hy as f32, 6.8, 5.4, b'b');
    fill_ellipse(grid, hx as f32, (hy + 1) as f32, 4.8, 3.4, b'm');
    // Ears
    stamp(grid, hx - 6, hy - 7, &[".b..", "bnb.", "bnnb"]);
    stamp(grid, hx + 2, hy - 7, &["..b.", ".bnb", "bnnb"]);

    // Tucked paws at base
    fill_rect(grid, cx + 1, base_y - 2, 3, 2, b'd');
    fill_rect(grid, cx + 6, base_y - 2, 3, 2, b'd');

    apply_outline(grid);
}

/// Real mid-air leaping silhouette matching `public/bagira/pixel/jump.png`.
fn draw_jump_cat(grid: &mut [[u8; GRID_W]; GRID_H], cx: isize, base_y: isize, frame_up: bool) {
    let by = if frame_up { base_y - 2 } else { base_y };
    // Streaming fluffy tail out behind left
    fill_ellipse(grid, (cx - 10) as f32, (by - 9) as f32, 3.8, 2.2, b'b');
    plot(grid, cx - 12, by - 10, b'h');
    // Back legs pushed backward
    fill_rect(grid, cx - 8, by - 3, 3, 3, b'd');
    fill_rect(grid, cx - 5, by - 2, 2, 3, b'b');
    // Torso angled slightly upward
    fill_ellipse(grid, cx as f32, (by - 7) as f32, 7.6, 4.8, b'b');
    fill_ellipse(grid, cx as f32, (by - 6) as f32, 5.5, 3.2, b'm');
    plot(grid, cx - 3, by - 11, b'h');
    // Front paws reaching forward-right
    fill_rect(grid, cx + 5, by - 4, 3, 2, b'b');
    fill_rect(grid, cx + 8, by - 6, 3, 2, b'b');
    // Head tucked forward-right
    let hx = cx + 6;
    let hy = by - 11;
    fill_ellipse(grid, hx as f32, hy as f32, 5.8, 4.8, b'b');
    fill_ellipse(grid, hx as f32, (hy + 1) as f32, 4.0, 3.0, b'm');
    stamp(grid, hx - 5, hy - 6, &[".b..", "bnb.", "bnnb"]);
    stamp(grid, hx + 1, hy - 6, &["..b.", ".bnb", "bnnb"]);
    apply_outline(grid);
}

/// Real play-bow stretch silhouette matching `public/bagira/pixel/stretch.png`.
fn draw_stretch_cat(grid: &mut [[u8; GRID_W]; GRID_H], cx: isize, base_y: isize, tail_flick: bool) {
    let tx = if tail_flick { 1 } else { 0 };
    // Tall upright curved tail on the left
    fill_ellipse(grid, (cx - 10 + tx) as f32, (base_y - 12) as f32, 2.3, 4.8, b'b');
    fill_ellipse(grid, (cx - 9) as f32, (base_y - 7) as f32, 2.4, 3.0, b'd');
    plot(grid, cx - 10 + tx, base_y - 16, b'h');
    // Raised rump on left sloping down to low chest
    fill_ellipse(grid, (cx - 5) as f32, (base_y - 7) as f32, 5.2, 5.2, b'b');
    fill_ellipse(grid, cx as f32, (base_y - 5) as f32, 5.4, 3.8, b'b');
    fill_ellipse(grid, (cx - 4) as f32, (base_y - 6) as f32, 3.4, 3.0, b'm');
    // Hind legs planted firmly
    fill_rect(grid, cx - 8, base_y - 3, 3, 3, b'd');
    // Outstretched front paws forward on the ground
    fill_rect(grid, cx + 4, base_y - 2, 8, 2, b'b');
    // Low playful head resting near paws
    let hx = cx + 6;
    let hy = base_y - 7;
    fill_ellipse(grid, hx as f32, hy as f32, 5.8, 4.6, b'b');
    fill_ellipse(grid, hx as f32, (hy + 1) as f32, 4.0, 2.8, b'm');
    stamp(grid, hx - 5, hy - 6, &[".b..", "bnb.", "bnnb"]);
    stamp(grid, hx + 1, hy - 6, &["..b.", ".bnb", "bnnb"]);
    apply_outline(grid);
}

#[derive(Clone, Copy)]
enum Face {
    Neutral,
    Blink,
    Watch,
    Happy,
    Love,
    Sleep,
    Drowsy,
}

fn draw_face(grid: &mut [[u8; GRID_W]; GRID_H], lx: isize, rx: isize, ey: isize, face: Face) {
    let mid = (lx + rx) / 2;
    match face {
        Face::Neutral => {
            for ex in [lx, rx] {
                fill_rect(grid, ex - 1, ey - 1, 3, 3, b'e');
                fill_rect(grid, ex, ey, 2, 2, b'q');
                plot(grid, ex - 1, ey - 1, b'E');
                plot(grid, ex, ey - 1, b'w');
            }
            plot(grid, mid, ey + 2, b'n');
            plot(grid, mid - 1, ey + 3, b'q');
            plot(grid, mid + 1, ey + 3, b'q');
        }
        Face::Blink => {
            fill_rect(grid, lx - 1, ey, 3, 1, b'e');
            fill_rect(grid, rx - 1, ey, 3, 1, b'e');
            plot(grid, mid, ey + 2, b'n');
        }
        Face::Watch => {
            for ex in [lx, rx] {
                fill_rect(grid, ex - 1, ey - 2, 3, 4, b'e');
                fill_rect(grid, ex, ey - 1, 2, 2, b'q');
                plot(grid, ex, ey - 2, b'w');
            }
            plot(grid, mid, ey + 2, b'n');
            plot(grid, mid, ey + 3, b'M');
        }
        Face::Happy => {
            for ex in [lx, rx] {
                plot(grid, ex - 1, ey, b'E');
                plot(grid, ex, ey - 1, b'e');
                plot(grid, ex + 1, ey, b'E');
            }
            plot(grid, mid, ey + 2, b'n');
            fill_rect(grid, mid - 1, ey + 3, 2, 1, b'M');
        }
        Face::Love => {
            stamp(grid, lx - 1, ey - 1, &["E..", ".e.", "E.."]);
            stamp(grid, rx - 1, ey - 1, &["..E", ".e.", "..E"]);
            plot(grid, mid, ey + 2, b'n');
            fill_rect(grid, mid - 1, ey + 3, 2, 1, b'M');
        }
        Face::Sleep => {
            fill_rect(grid, lx - 1, ey, 3, 1, b'n');
            fill_rect(grid, rx - 1, ey, 3, 1, b'n');
            plot(grid, mid, ey + 2, b'n');
        }
        Face::Drowsy => {
            fill_rect(grid, lx - 1, ey, 3, 1, b'e');
            fill_rect(grid, rx - 1, ey, 3, 1, b'e');
            fill_rect(grid, lx - 1, ey - 1, 3, 1, b'd');
            fill_rect(grid, rx - 1, ey - 1, 3, 1, b'd');
            plot(grid, mid, ey + 2, b'n');
        }
    }
}

/// Renders one frame of Bagira into a pure-Rust `BgraBuffer` (`36 × 28 = 1,008` grid cells).
pub fn render_pet_bgra(pose: Pose, frame: u8, scale: u32) -> BgraBuffer {
    let f = frame % 2 == 1;
    let mut g = empty_grid();

    match pose {
        Pose::Sit => {
            draw_front_cat(&mut g, 16, 26, f, false);
            draw_face(&mut g, 12, 20, 12, if f { Face::Blink } else { Face::Neutral });
        }
        Pose::Loaf => {
            draw_loaf_cat(&mut g, 16, 26, false, f);
            draw_face(&mut g, 18, 22, 16, if f { Face::Blink } else { Face::Neutral });
        }
        Pose::Sleep => {
            draw_loaf_cat(&mut g, 16, 26, true, f);
            draw_face(&mut g, 18, 22, 19, Face::Sleep);
            if f {
                stamp(&mut g, 27, 4, &["zzzz", "..z.", ".z..", "zzzz"]);
            } else {
                stamp(&mut g, 25, 8, &["zzz", ".z.", "zzz"]);
            }
        }
        Pose::Watch => {
            draw_front_cat(&mut g, 16, 26, f, true);
            draw_face(&mut g, 12, 20, 12, Face::Watch);
        }
        Pose::Coding => {
            // Cozy 3/4 side view with glowing laptop tucked RIGHT under Bagira's front paws!
            draw_loaf_cat(&mut g, 13, 26, false, f);
            draw_face(&mut g, 15, 19, 16, Face::Neutral);
            stamp(
                &mut g,
                19,
                18,
                if f {
                    &[
                        ".......kkkkkk",
                        "......kzgugsk",
                        "......kzuugsk",
                        "......kzzuusk",
                        "kkkkkkkSzzssk",
                        "kSSSSSSSSSSSk",
                        ".kkkkkkkkkkk.",
                    ]
                } else {
                    &[
                        ".......kkkkkk",
                        "......kzuuzsk",
                        "......kzgzzsk",
                        "......kzzugsk",
                        "kkkkkkkSzzssk",
                        "kSSSSSSSSSSSk",
                        ".kkkkkkkkkkk.",
                    ]
                },
            );
            // Animated typing paw tapping keyboard
            plot(&mut g, 20, if f { 21 } else { 22 }, b'b');
            plot(&mut g, 21, if f { 21 } else { 22 }, b'm');
        }
        Pose::Meeting => {
            draw_front_cat(&mut g, 16, 26, f, false);
            draw_face(&mut g, 12, 20, 12, Face::Neutral);
            stamp(
                &mut g,
                6,
                4,
                &[
                    "......uuuuuuuu......",
                    "....uu........uu....",
                    "...u............u...",
                    "..u..............u..",
                    ".u................u.",
                    ".u................u.",
                    "UUu..............uUU",
                    "UUu..............uUU",
                    "UUu..............uUU",
                    ".UUu................",
                    "..uuu...............",
                    "....uuuu............",
                ],
            );
            plot(&mut g, 14, 15, if f { b'w' } else { b'g' });
            plot(&mut g, 15, 15, b'g');
            if f {
                stamp(&mut g, 28, 8, &[".u", "..u", "..u", ".u"]);
                stamp(&mut g, 31, 7, &[".u", "..u", "..u", "..u", ".u"]);
            }
        }
        Pose::Entertainment => {
            draw_loaf_cat(&mut g, 13, 26, false, f);
            draw_face(&mut g, 15, 19, 16, Face::Happy);
            stamp(
                &mut g,
                25,
                if f { 15 } else { 16 },
                &[
                    "..yYwy..",
                    ".YwyYwy.",
                    ".kkkkkk.",
                    ".krwrwk.",
                    ".krwrwk.",
                    ".krwrwk.",
                    ".krwrwk.",
                    ".kkkkkk.",
                ],
            );
            if f {
                stamp(&mut g, 28, 12, &["Y", "y"]);
                stamp(&mut g, 3, 6, &[".t.", "twt", ".t."]);
            }
        }
        Pose::Charge => {
            draw_front_cat(&mut g, 15, 26, true, f);
            draw_face(&mut g, 11, 19, 12, Face::Happy);
            stamp(
                &mut g,
                25,
                if f { 3 } else { 4 },
                if f {
                    &[
                        "...kww",
                        "..kwy.",
                        ".kwwyk",
                        "kwwwwk",
                        "..kwy.",
                        ".kwk..",
                        "kwk...",
                    ]
                } else {
                    &[
                        "...kyy",
                        "..kyy.",
                        ".kyyyk",
                        "kyyyyk",
                        "..kyy.",
                        ".kyk..",
                        "kyk...",
                    ]
                },
            );
            if f {
                plot(&mut g, 24, 4, b'Y');
                plot(&mut g, 32, 7, b'Y');
            }
        }
        Pose::LowBat => {
            draw_loaf_cat(&mut g, 16, 26, true, false);
            draw_face(&mut g, 18, 22, 19, Face::Drowsy);
            stamp(
                &mut g,
                20,
                5,
                if f {
                    &[
                        "sssssssss.",
                        "sdd.....ss",
                        "sdd.....ss",
                        "sdd.....ss",
                        "sssssssss.",
                    ]
                } else {
                    &[
                        "sssssssss.",
                        "srr.....ss",
                        "srr.....ss",
                        "srr.....ss",
                        "sssssssss.",
                    ]
                },
            );
        }
        Pose::Glasses => {
            draw_front_cat(&mut g, 16, 26, f, false);
            draw_face(&mut g, 12, 20, 12, Face::Neutral);
            stamp(
                &mut g,
                8,
                9,
                if f {
                    &[
                        ".kkkkk...kkkkk..",
                        "kwwaaakkkwwaaak.",
                        "kwaaaak.kwaaaak.",
                        "kaaaaak.kaaaaak.",
                        ".kkkkk...kkkkk..",
                    ]
                } else {
                    &[
                        ".kkkkk...kkkkk..",
                        "kaawaaakkkaawaa.",
                        "kaaaaak.kaaaaak.",
                        "kaaaaak.kaaaaak.",
                        ".kkkkk...kkkkk..",
                    ]
                },
            );
        }
        Pose::Drink => {
            draw_front_cat(&mut g, 16, 26, f, false);
            draw_face(&mut g, 12, 20, 12, Face::Happy);
            stamp(
                &mut g,
                12,
                if f { 17 } else { 18 },
                &[
                    "kkkkkkkk",
                    "kaaaaaak",
                    "kuuuauuk",
                    "kuuuuauk",
                    "kUUuuUUk",
                    ".kkkkkk.",
                ],
            );
            if f {
                plot(&mut g, 16, 15, b'a');
            }
        }
        Pose::Snack => {
            draw_front_cat(&mut g, 16, 26, f, false);
            draw_face(&mut g, 12, 20, 12, Face::Love);
            stamp(
                &mut g,
                11,
                if f { 18 } else { 19 },
                &[
                    "..oooo...O",
                    ".oowooo.OO",
                    "oooooooOOO",
                    ".oooooo.OO",
                    "..oooo...O",
                ],
            );
        }
        Pose::Celebrate => {
            let bounce = if f { -2 } else { 0 };
            draw_front_cat(&mut g, 16, 26 + bounce, true, true);
            draw_face(&mut g, 12, 20, 12 + bounce, Face::Love);
            stamp(&mut g, 2, if f { 2 } else { 4 }, &[".y.", "ywy", ".y."]);
            stamp(&mut g, 30, if f { 4 } else { 2 }, &[".g.", "gwg", ".g."]);
            stamp(&mut g, 14, if f { 0 } else { 1 }, &[".p.p.", "ppppp", ".ppp.", "..p.."]);
        }
        Pose::Jump => {
            draw_jump_cat(&mut g, 16, 24, f);
            draw_face(&mut g, 20, 24, if f { 11 } else { 13 }, Face::Happy);
            stamp(&mut g, 30, 3, &[".y.", "ywy", ".y."]);
        }
        Pose::Stretch => {
            draw_stretch_cat(&mut g, 16, 26, f);
            draw_face(&mut g, 20, 24, 19, Face::Happy);
            stamp(&mut g, 4, 5, &[".y.", "ywy", ".y."]);
        }
    }

    BgraBuffer::from_grid(&g, scale)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_has_over_700_cells() {
        assert!(GRID_CELLS >= 700, "expected >= 700 cells, got {GRID_CELLS}");
        assert_eq!(GRID_CELLS, 1008);
    }

    #[test]
    fn bgra_buffer_renders_non_empty_pixels_for_all_poses_and_frames() {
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
            let f0 = render_pet_bgra(Pose::from_str(name), 0, 2);
            let f1 = render_pet_bgra(Pose::from_str(name), 1, 2);
            assert_eq!(f0.width, (GRID_W * 2) as u32);
            assert_eq!(f0.height, (GRID_H * 2) as u32);
            assert_eq!(f0.bgra.len(), (f0.width * f0.height * 4) as usize);
            assert!(f0.bgra.iter().any(|&v| v > 0), "{name} frame 0 should draw pixels");
            assert_ne!(f0.bgra, f1.bgra, "{name} should animate between frame 0 and frame 1");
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
