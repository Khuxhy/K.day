//! Pure-Rust BGRA pixel-buffer mascot renderer for Bagira (inspired by Muelle's `apps/dock/src/mascot/art.rs`).
//!
//! Grid dimensions: 36 × 26 = **936 grid cells** (exceeding 700+ cells) with zero PNG assets.
//! Follows pixel-art-sprites principles: hard crisp edges, hue-shifted limited palette,
//! strong silhouette readability, true 3/4 side views, and multi-frame procedural animations.

use serde::Serialize;

pub const GRID_W: usize = 36;
pub const GRID_H: usize = 26;
pub const GRID_CELLS: usize = GRID_W * GRID_H; // 936 cells (> 700)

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

/// Hue-shifted limited palette for Bagira (fluffy black Persian cat with warm amber eyes).
/// Crisp contrast on both dark and light UI themes.
#[inline]
fn palette_rgb(cell: u8) -> Option<[u8; 3]> {
    Some(match cell {
        // Bagira's warm espresso-charcoal Persian fur ramp (hue-shifted cool-dark -> warm-rim)
        b'k' => [20, 16, 22],    // Deep ink outline
        b'd' => [38, 34, 44],    // Shadow fur
        b'b' => [52, 48, 60],    // Primary charcoal fur
        b'm' => [70, 66, 80],    // Mid fluffy tuft
        b'c' => [88, 84, 100],   // Soft chest/cheek fur
        b'h' => [128, 124, 146], // Glossy forehead/ear rim highlight
        b'n' => [212, 138, 152], // Dusty rose inner ears & nose
        b'p' => [244, 148, 168], // Soft blush cheeks / heart
        b'M' => [228, 92, 106],  // Happy open mouth interior

        // Signature amber-orange Persian eyes
        b'e' => [245, 158, 11],  // Amber iris
        b'E' => [251, 191, 36],  // Bright gold iris highlight
        b'w' => [255, 251, 240], // Crisp eye sparkle / shine
        b'q' => [18, 16, 22],    // Pupil / dark mouth

        // Crisp prop palette
        b'z' => [226, 232, 240], // Light metal / laptop lid / zZ
        b's' => [148, 163, 184], // Slate frame / battery outline
        b'u' => [56, 189, 248],  // Sky blue (headset, water, screen)
        b'U' => [2, 132, 199],   // Deeper blue (headset cup, water shade)
        b'a' => [186, 230, 253], // Pale cyan (blue-light glasses, bubbles)
        b'g' => [74, 222, 128],  // Live green (mic LED, code cursor)
        b'r' => [239, 68, 68],   // Popcorn stripe / low battery
        b'y' => [250, 204, 21],  // Golden bolt / stars / butter popcorn
        b'Y' => [254, 240, 138], // Pale yellow glow
        b'o' => [251, 146, 60],  // Orange fish treat
        b'O' => [234, 88, 12],   // Fish tail shade
        b't' => [192, 132, 252], // Purple movie sparkle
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

/// Automatically draws a crisp 1-pixel warm ink outline (`k`) around all opaque silhouette cells.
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

/// Draws Bagira's signature front/3-quarter sitting Persian silhouette centered at (cx, cy).
fn draw_front_cat(
    grid: &mut [[u8; GRID_W]; GRID_H],
    cx: isize,
    base_y: isize,
    tail_up: bool,
    step_paw: bool,
) {
    // Fluffy curled tail behind right hip
    let tail_dy = if tail_up { -1 } else { 0 };
    fill_ellipse(grid, (cx + 9) as f32, (base_y - 4 + tail_dy) as f32, 3.0, 2.2, b'd');
    fill_ellipse(grid, (cx + 11) as f32, (base_y - 7 + tail_dy) as f32, 2.2, 3.5, b'b');
    plot(grid, cx + 11, base_y - 9 + tail_dy, b'm');

    // Plump Persian body & chest fluff
    fill_ellipse(grid, cx as f32, (base_y - 6) as f32, 8.2, 6.2, b'b');
    fill_ellipse(grid, cx as f32, (base_y - 5) as f32, 5.4, 4.2, b'c');
    fill_ellipse(grid, cx as f32, (base_y - 3) as f32, 4.2, 2.2, b'm');

    // Big fluffy Persian head
    fill_ellipse(grid, cx as f32, (base_y - 14) as f32, 8.4, 6.3, b'b');
    // Side cheek fluff tufts
    fill_rect(grid, cx - 9, base_y - 13, 2, 3, b'b');
    fill_rect(grid, cx + 8, base_y - 13, 2, 3, b'b');
    fill_rect(grid, cx - 8, base_y - 15, 1, 2, b'm');
    fill_rect(grid, cx + 8, base_y - 15, 1, 2, b'm');
    // Subtle cheek/forehead shading + specular rim
    fill_ellipse(grid, cx as f32, (base_y - 12) as f32, 6.0, 3.6, b'm');
    fill_rect(grid, cx - 3, base_y - 19, 4, 1, b'h');
    plot(grid, cx - 4, base_y - 18, b'h');

    // Pointed fluffy ears + dusty-rose inner ears
    stamp(
        grid,
        cx - 7,
        base_y - 22,
        &[
            ".b...",
            "bnb..",
            "bnnm.",
            "bnnbb",
        ],
    );
    stamp(
        grid,
        cx + 3,
        base_y - 22,
        &[
            "...b.",
            "..bnb",
            ".mnnb",
            "bbnnb",
        ],
    );

    // Front paws
    let lp_y = if step_paw { base_y - 2 } else { base_y - 1 };
    fill_rect(grid, cx - 5, lp_y - 1, 3, 2, b'b');
    fill_rect(grid, cx + 2, base_y - 2, 3, 2, b'b');
    plot(grid, cx - 4, lp_y, b'm');
    plot(grid, cx + 3, base_y - 1, b'm');

    apply_outline(grid);
}

/// Draws Bagira's true 3/4 SIDE VIEW silhouette facing right (loaf / coding / entertainment / lowbat / sleep).
fn draw_side_cat(
    grid: &mut [[u8; GRID_W]; GRID_H],
    cx: isize,
    base_y: isize,
    low_curl: bool,
    tail_flick: bool,
) {
    // High fluffy side tail
    let td = if tail_flick { 1 } else { 0 };
    if low_curl {
        fill_ellipse(grid, (cx - 10) as f32, (base_y - 2) as f32, 4.0, 2.0, b'd');
        fill_rect(grid, cx - 12, base_y - 4 + td, 3, 2, b'b');
    } else {
        fill_ellipse(grid, (cx - 10) as f32, (base_y - 6) as f32, 2.6, 4.5, b'd');
        fill_ellipse(grid, (cx - 11 + td) as f32, (base_y - 11) as f32, 2.4, 3.6, b'b');
        plot(grid, cx - 11 + td, base_y - 14, b'm');
    }

    // Long cozy rounded side body
    let body_h: f32 = if low_curl { 4.2 } else { 5.4 };
    fill_ellipse(grid, (cx - 2) as f32, base_y as f32 - body_h, 8.8, body_h, b'b');
    fill_ellipse(grid, (cx - 2) as f32, base_y as f32 - body_h + 1.0, 6.8, body_h * 0.65, b'm');
    fill_rect(grid, cx - 6, base_y - (body_h as isize * 2) + 1, 5, 1, b'h');

    // Head forward-right (3/4 profile!)
    let head_y = if low_curl { base_y - 7 } else { base_y - 10 };
    fill_ellipse(grid, (cx + 5) as f32, head_y as f32, 6.8, 5.4, b'b');
    fill_ellipse(grid, (cx + 5) as f32, (head_y + 1) as f32, 4.8, 3.5, b'm');
    fill_rect(grid, cx + 3, head_y - 5, 3, 1, b'h');

    // Side-profile ears
    stamp(grid, cx, head_y - 7, &[".b..", "bnb.", "bnnb"]);
    stamp(grid, cx + 7, head_y - 7, &["..b.", ".bnb", "bnnb"]);

    // Tucked paws
    fill_rect(grid, cx + 2, base_y - 2, 3, 2, b'b');
    fill_rect(grid, cx + 7, base_y - 2, 3, 2, b'b');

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
            // Big expressive glowing amber Persian eyes + crisp white sparkle
            for ex in [lx, rx] {
                fill_rect(grid, ex - 1, ey - 1, 3, 3, b'e');
                fill_rect(grid, ex, ey, 2, 2, b'q');
                plot(grid, ex - 1, ey - 1, b'E');
                plot(grid, ex, ey - 1, b'w');
            }
            // Rosy cheeks + tiny pink nose + crisp ω mouth
            plot(grid, lx - 2, ey + 2, b'p');
            plot(grid, rx + 2, ey + 2, b'p');
            plot(grid, mid, ey + 2, b'n');
            plot(grid, mid - 1, ey + 3, b'q');
            plot(grid, mid + 1, ey + 3, b'q');
        }
        Face::Blink => {
            fill_rect(grid, lx - 1, ey, 3, 1, b'e');
            fill_rect(grid, rx - 1, ey, 3, 1, b'e');
            plot(grid, lx - 2, ey + 2, b'p');
            plot(grid, rx + 2, ey + 2, b'p');
            plot(grid, mid, ey + 2, b'n');
        }
        Face::Watch => {
            for ex in [lx, rx] {
                fill_rect(grid, ex - 1, ey - 2, 3, 4, b'e');
                fill_rect(grid, ex, ey - 1, 2, 2, b'q');
                plot(grid, ex, ey - 2, b'w');
            }
            plot(grid, lx - 2, ey + 2, b'p');
            plot(grid, rx + 2, ey + 2, b'p');
            plot(grid, mid, ey + 2, b'n');
            plot(grid, mid, ey + 3, b'M');
        }
        Face::Happy => {
            for ex in [lx, rx] {
                plot(grid, ex - 1, ey, b'E');
                plot(grid, ex, ey - 1, b'e');
                plot(grid, ex + 1, ey, b'E');
            }
            plot(grid, lx - 2, ey + 2, b'p');
            plot(grid, rx + 2, ey + 2, b'p');
            plot(grid, mid, ey + 2, b'n');
            fill_rect(grid, mid - 1, ey + 3, 2, 1, b'M');
        }
        Face::Love => {
            // > < happy eyes
            stamp(grid, lx - 1, ey - 1, &["E..", ".e.", "E.."]);
            stamp(grid, rx - 1, ey - 1, &["..E", ".e.", "..E"]);
            plot(grid, lx - 2, ey + 2, b'p');
            plot(grid, rx + 2, ey + 2, b'p');
            plot(grid, mid, ey + 2, b'n');
            fill_rect(grid, mid - 1, ey + 3, 2, 1, b'M');
        }
        Face::Sleep => {
            fill_rect(grid, lx - 1, ey, 3, 1, b'E');
            fill_rect(grid, rx - 1, ey, 3, 1, b'E');
            plot(grid, mid, ey + 2, b'n');
        }
        Face::Drowsy => {
            fill_rect(grid, lx - 1, ey, 3, 2, b'e');
            fill_rect(grid, rx - 1, ey, 3, 2, b'e');
            fill_rect(grid, lx - 1, ey - 1, 3, 1, b'd');
            fill_rect(grid, rx - 1, ey - 1, 3, 1, b'd');
            plot(grid, mid, ey + 2, b'n');
            plot(grid, mid + 2, ey + 3, b'u'); // Tiny drop/tear
        }
    }
}

/// Renders one frame of Bagira directly into a pure-Rust `BgraBuffer` (`36 × 26 = 936` grid cells).
pub fn render_pet_bgra(pose: Pose, frame: u8, scale: u32) -> BgraBuffer {
    let f = frame % 2 == 1;
    let mut g = empty_grid();

    match pose {
        Pose::Sit => {
            draw_front_cat(&mut g, 16, 24, f, false);
            draw_face(&mut g, 12, 20, 11, if f { Face::Blink } else { Face::Neutral });
        }
        Pose::Loaf => {
            draw_side_cat(&mut g, 16, 24, true, f);
            draw_face(&mut g, 19, 24, 17, if f { Face::Blink } else { Face::Neutral });
        }
        Pose::Sleep => {
            draw_side_cat(&mut g, 15, 24, true, f);
            draw_face(&mut g, 18, 23, 17, Face::Sleep);
            if f {
                stamp(&mut g, 27, 4, &["zzzz", "..z.", ".z..", "zzzz"]);
            } else {
                stamp(&mut g, 26, 8, &["zzz", ".z.", "zzz"]);
            }
        }
        Pose::Watch => {
            draw_front_cat(&mut g, 16, 24, f, true);
            draw_face(&mut g, 12, 20, 11, Face::Watch);
        }
        Pose::Coding => {
            // True 3/4 side view typing on a glowing laptop!
            draw_side_cat(&mut g, 12, 24, false, f);
            draw_face(&mut g, 15, 20, 14, Face::Neutral);
            // Laptop with animated screen glow + typing paw tap
            stamp(
                &mut g,
                22,
                16,
                if f {
                    &[
                        ".......kkkkk",
                        "......kzgugk",
                        "......kzuugk",
                        "......kzzuuk",
                        "kkkkkkkszzzk",
                        "kssssssssssk",
                        ".kkkkkkkkkk.",
                    ]
                } else {
                    &[
                        ".......kkkkk",
                        "......kzuuzk",
                        "......kzgzzk",
                        "......kzzugk",
                        "kkkkkkkszzzk",
                        "kssssssssssk",
                        ".kkkkkkkkkk.",
                    ]
                },
            );
            // Animated tapping paw near keyboard
            plot(&mut g, 23, if f { 19 } else { 20 }, b'b');
            plot(&mut g, 24, if f { 19 } else { 20 }, b'm');
        }
        Pose::Meeting => {
            // Front/3-4 Bagira wearing sleek sky-blue headset + pulsing live green LED + waves!
            draw_front_cat(&mut g, 16, 24, f, false);
            draw_face(&mut g, 12, 20, 11, Face::Neutral);
            stamp(
                &mut g,
                6,
                2,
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
            plot(&mut g, 14, 13, if f { b'w' } else { b'g' });
            plot(&mut g, 15, 13, b'g');
            if f {
                stamp(&mut g, 28, 7, &[".u", "..u", "..u", ".u"]);
                stamp(&mut g, 31, 6, &[".u", "..u", "..u", "..u", ".u"]);
            }
        }
        Pose::Entertainment => {
            // Cozy 3/4 side view lounging beside a striped popcorn bucket!
            draw_side_cat(&mut g, 12, 24, true, f);
            draw_face(&mut g, 15, 20, 17, Face::Happy);
            stamp(
                &mut g,
                25,
                if f { 13 } else { 14 },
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
                stamp(&mut g, 28, 10, &["Y", "y"]);
                stamp(&mut g, 4, 6, &[".t.", "twt", ".t."]);
            }
        }
        Pose::Charge => {
            draw_front_cat(&mut g, 15, 24, true, f);
            draw_face(&mut g, 11, 19, 11, Face::Happy);
            stamp(
                &mut g,
                25,
                if f { 2 } else { 3 },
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
                plot(&mut g, 24, 3, b'Y');
                plot(&mut g, 32, 6, b'Y');
            }
        }
        Pose::LowBat => {
            draw_side_cat(&mut g, 15, 24, true, false);
            draw_face(&mut g, 18, 23, 17, Face::Drowsy);
            // Blinking red low-battery icon above back
            stamp(
                &mut g,
                21,
                4,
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
            draw_front_cat(&mut g, 16, 24, f, false);
            draw_face(&mut g, 12, 20, 11, Face::Neutral);
            stamp(
                &mut g,
                8,
                8,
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
            draw_front_cat(&mut g, 16, 24, f, false);
            draw_face(&mut g, 12, 20, 11, Face::Happy);
            stamp(
                &mut g,
                12,
                if f { 15 } else { 16 },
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
                plot(&mut g, 16, 13, b'a');
            }
        }
        Pose::Snack => {
            draw_front_cat(&mut g, 16, 24, f, false);
            draw_face(&mut g, 12, 20, 11, Face::Love);
            stamp(
                &mut g,
                11,
                if f { 16 } else { 17 },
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
            draw_front_cat(&mut g, 16, 23 + bounce, true, true);
            draw_face(&mut g, 12, 20, 10 + bounce, Face::Love);
            stamp(&mut g, 2, if f { 2 } else { 4 }, &[".y.", "ywy", ".y."]);
            stamp(&mut g, 30, if f { 4 } else { 2 }, &[".g.", "gwg", ".g."]);
            stamp(&mut g, 15, if f { 0 } else { 1 }, &[".p.p.", "ppppp", ".ppp.", "..p.."]);
        }
        Pose::Jump => {
            let bounce = if f { -2 } else { -1 };
            draw_side_cat(&mut g, 16, 22 + bounce, false, true);
            draw_face(&mut g, 19, 24, 12 + bounce, Face::Happy);
            stamp(&mut g, 29, 3, &[".y.", "ywy", ".y."]);
        }
        Pose::Stretch => {
            draw_side_cat(&mut g, 16, 24, false, f);
            draw_face(&mut g, 19, 24, 14, Face::Happy);
            stamp(&mut g, 4, 4, &[".y.", "ywy", ".y."]);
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
        assert_eq!(GRID_CELLS, 936);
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
