# SRS — MOSO (moso.vn)

## 1. Giới thiệu & Phạm vi
MOSO là một nền tảng AI Proptech (Công nghệ Bất động sản) tại Việt Nam, tập trung vào việc cung cấp dữ liệu bất động sản xác thực ("nhà thật – giá thật – địa chỉ thật"). Hệ thống kết nối người mua, người bán và môi giới thông qua các công cụ phân tích dữ liệu thông minh (AI Insight), bản đồ số và hệ thống đánh giá uy tín.

Phạm vi tài liệu này đặc tả các yêu cầu chức năng và phi chức năng dựa trên dữ liệu quan sát từ hệ thống moso.vn, phục vụ cho việc hiểu cấu trúc và vận hành của nền tảng.

## 2. Actors
| ID | Tên | Mô tả |
| :--- | :--- | :--- |
| buyer-tenant | Người mua/thuê nhà | Tìm kiếm bất động sản, xem phân tích AI và tính toán tài chính. |
| seller-landlord | Chủ nhà/Người bán | Đăng tin rao bán/cho thuê và quản lý nhu cầu cộng đồng. |
| broker | Môi giới BĐS | Đăng tin, khai thác kho dự án và xây dựng uy tín qua MOSO Score. |
| admin-manager | Ban quản lý/Admin | Kiểm duyệt tin đăng, xác thực dữ liệu và quản trị hệ thống. |

## 3. Functional Requirements
| ID | Phát biểu | Feature | Actor | Priority | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-01 | Tìm kiếm BĐS theo từ khóa địa chỉ, khu vực và lọc chi tiết (giá, diện tích, phòng ngủ). | F01Status | buyer-tenant, broker | Must | observed: `moso.vn/` |
| FR-02 | Khoanh vùng khu vực địa lý trên bản đồ để tìm kiếm bất động sản. | F02MapSearch | buyer-tenant | Should | observed: `moso.vn/mua-ban-nha-dat` |
| FR-03 | Đăng tin rao bán/cho thuê BĐS với đầy đủ mô tả và hình ảnh. | F03PostListing | seller-landlord, broker | Must | observed: `moso.vn/quyen-loi-moi-gioi` |
| FR-04 | Quy trình kiểm duyệt và gán nhãn "Tin xác thực" (nhà thật, giá thật, địa chỉ thật). | F04Verification | admin-manager | Must | observed: `moso.vn/quyen-loi-moi-gioi` |
| FR-05 | Cung cấp thông tin AI Insight về tính thanh khoản và nhu cầu thị trường. | F05AIInsight | buyer-tenant | Should | observed: `moso.vn/ban-nha-mat-tien...` |
| FR-06 | Tự động tính toán và hiển thị điểm MOSO Score để xếp hạng môi giới. | F06BrokerRanking | broker | Should | observed: `moso.vn/moi-gioi-nha-dat` |
| FR-07 | Công cụ ước tính khoản vay thế chấp, số tiền trả hàng tháng và lãi suất. | F07LoanCalculator | buyer-tenant | Could | observed: `moso.vn/ban-nha-mat-tien...` |
| FR-08 | Đăng tin nhu cầu (mua/thuê) và kết nối trực tiếp trên bảng tin cộng đồng. | F09DemandMatching | buyer-tenant, seller-landlord | Should | observed: `moso.vn/` |

## 4. Non-Functional Requirements
| ID | Category | Phát biểu | Evidence |
| :--- | :--- | :--- | :--- |
| NFR-01 | Trust | Đảm bảo 100% tin đăng nhãn 'Xác thực' đã qua kiểm tra thực tế. | observed: `moso.vn/quyen-loi-moi-gioi` |
| NFR-02 | Security | Bảo mật thông tin cá nhân và dữ liệu BĐS theo chính sách bảo mật. | observed: `moso.vn/chinh-sach-bao-mat` |
| NFR-03 | Usability | Hoạt động đồng bộ trên Web, iOS và Android. | observed: `moso.vn/tai-ung-dung` |
| NFR-04 | Performance | Thời gian phản hồi tìm kiếm bản đồ và AI Insight không quá 3 giây. | inferred (conf 0.8) |

## 5. Modules & Data Entities

### Modules
- **M01 Search Service**: Xử lý bộ máy tìm kiếm và lọc.
- **M02 Map Integration Service**: Tích hợp bản đồ (Google Maps).
- **M03 Listing Manager**: Quản lý vòng đời tin đăng.
- **M04 Verification Engine (Inferred)**: Quy trình phê duyệt và xác thực tin đăng.
- **M05 AI Analytics (Inferred)**: Xử lý dữ liệu lớn để đưa ra Insight thanh khoản.
- **M06 Reputation System (Inferred)**: Tính toán điểm MOSO Score.
- **M07 Financial Tools**: Widget tính toán tài chính.
- **M08 Project Service**: Quản lý danh mục dự án BĐS.
- **M09 Social Matching**: Quản lý bảng tin cộng đồng và kết nối nhu cầu.
- **M10 API Gateway (Inferred)**: Cổng kết nối cho ứng dụng di động.
- **M11 Auth Service (Inferred)**: Quản lý định danh và phân quyền người dùng.

### Data Entities
- **E01 Listing (Tin đăng)**: id, title, price, area, address, status_verified, images.
- **E02 User (Người dùng)**: id, full_name, phone, email, role, avatar.
- **E03 Project (Dự án)**: id, project_name, developer, location, status_booking.
- **E04 Demand Request (Nhu cầu)**: id, user_id, requirement_type, budget_range, location_preference.
- **E05 MOSO Score (Điểm uy tín)**: broker_id, total_score, activity_points, trust_points.

## 6. Ghi chú độ tin cậy
- **Quan sát trực tiếp (Observed):** 85%. Các tính năng tìm kiếm, bản đồ, AI Insight, MOSO Score và công cụ tài chính đều hiển thị rõ ràng trên giao diện người dùng.
- **Suy luận (Inferred):** 15%. Các module backend (Verification Engine, AI Analytics, API Gateway) được suy luận dựa trên logic vận hành của các tính năng hiển thị để đảm bảo hệ thống hoạt động toàn diện.