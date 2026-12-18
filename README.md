# Geological 3D Platform (Demo)

Ứng dụng web trực quan hóa địa chất đô thị **Da Nang Urban Geological Pilot** bằng **Next.js + React + TypeScript**, gồm 3 chế độ hiển thị tương tác thực tế:

- **2D Map (mặc định):** Bản đồ nền **OpenStreetMap** (Leaflet) hiển thị ranh giới dự án, 24 lỗ khoan (`LK-001` – `LK-024`), 12 cọc móng (`P-01` – `P-12`), 5 đới địa chất và tuyến mặt cắt `A – A'`. Click từng điểm để xem bảng địa tầng.
- **3D Model:** Khối địa tầng 3D WebGL (Three.js) có địa hình bề mặt sần sùi và 12 cọc móng. Hỗ trợ xoay/zoom mượt 60fps, bật/tắt & chỉnh opacity từng lớp đất, phóng đại trục đứng (`Vertical Scale Z`) và tách tầng (`Exploded View`).
- **Cross Section:** Mặt cắt địa tầng `A – A'` (D3.js) đồng bộ dữ liệu với 2D/3D, rê chuột xem cao độ & địa tầng trực tiếp, hỗ trợ xuất **CSV / PNG** và toàn màn hình.

## 2 Cách mở ứng dụng

### Cách 1: Mở trực tiếp trên trình duyệt (GitHub Pages)
Không cần cài đặt — bấm trực tiếp vào link:

> **Live Demo:** https://ahlonger.github.io/Geological-platform-3d/

### Cách 2: Tải về máy & build / chạy local
Yêu cầu **Node.js >= 18**.

```bash
git clone https://github.com/ahlonger/Geological-platform-3d.git
cd Geological-platform-3d
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000` *(hoặc cổng Next.js hiển thị trên terminal)*.

```bash
# Build & chạy bản production
npm run build
npm start
```

## Công nghệ

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **2D / 3D / Chart:** Leaflet + OpenStreetMap · Three.js (`three` + `@types/three`) · D3.js

## Cấu trúc chính

```text
.github/workflows/deploy.yml     # Tự động build & deploy lên GitHub Pages
src/
├── app/                         # Layout, CSS tổng và trang chủ
├── data/                        # Dữ liệu LK, cọc móng và mô hình cao độ 3D
└── components/
    ├── TopNavBar.tsx            # Thanh điều hướng 2D / 3D / Cross Section
    ├── Map2DView.tsx            # Giao diện 2D + LeafletMapCanvas
    ├── Model3DView.tsx          # Giao diện 3D + ThreeGeologicalCanvas
    ├── CrossSectionView.tsx     # Mặt cắt địa tầng A – A'
    └── InspectorPanel.tsx       # Panel thông tin bên phải
```
