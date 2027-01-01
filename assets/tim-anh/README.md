# Bộ nhận diện cho "Tìm bằng hình ảnh"

Chỉ tải khi khách bấm nút máy ảnh. Không sửa tay.

| File | Nguồn | Giấy phép |
| --- | --- | --- |
| `khoanh.onnx` | Khoanh giày trong ảnh: DINOv2-small của Meta (`facebook/dinov2-small`), bản ONNX 4-bit `Xenova/dinov2-small` `model_q4.onnx` | Apache License 2.0 |
| `nhan-dien.onnx.1` … `.3` (cắt từ một file 54 MB, ghép lại khi chạy) | Nhận mẫu: `Marqo/marqo-fashionSigLIP`, `vision_model_q4f16.onnx` | Apache License 2.0 |
| `ort*` | onnxruntime-web 1.20.1 của Microsoft | MIT |
| `can-chinh.bin` | Phép căn chỉnh tính riêng từ ảnh của shop (float32: 768 số trung bình ảnh shop, 768 số trung bình ảnh khách, ma trận 768 × 256, 385 số chấm vùng có sản phẩm) để bỏ qua nền, ánh sáng, góc chụp | của shop |

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0 — MIT: https://github.com/microsoft/onnxruntime/blob/main/LICENSE

Không dùng MobileCLIP của Apple: giấy phép chỉ cho nghiên cứu, cấm dùng thương mại.
