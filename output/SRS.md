# SRS — MOSO (moso.vn)

## 1. Giới thiệu & Phạm vi
MOSO là nền tảng công nghệ bất động sản (Proptech) ứng dụng trí tuệ nhân tạo (AI) nhằm kết nối người mua, người bán và môi giới. Hệ thống tập trung vào việc cung cấp dữ liệu "nhà thật, giá thật" thông qua quy trình xác thực nghiêm ngặt và các công cụ phân tích thông minh như AI Insight và MOSO Score. Phạm vi tài liệu này đặc tả các yêu cầu nghiệp vụ, chức năng và phi chức năng dựa trên dữ liệu quan sát từ hệ thống moso.vn.

## 2. Actors
| ID | Tên | Mô tả |
| :--- | :--- | :--- |
| buyer-tenant | Người mua/thuê nhà | Tìm kiếm bất động sản, xem phân tích AI và kết nối nhu cầu. |
| seller-landlord | Chủ nhà/Người bán | Đăng tin rao bán/cho thuê và quản lý nhu cầu bất động sản. |
| broker | Môi giới (Broker) | Đăng tin, quản lý kho dự án và xây dựng uy tín qua điểm MOSO Score. |
| admin-manager | Ban quản lý/Admin | Kiểm duyệt nội dung, xác thực tin đăng và quản trị hệ thống. |

## 3. Functional Requirements
| ID | Phát biểu | Feature | Actor | Priority | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-01 | Tìm kiếm BĐS theo từ khóa, địa chỉ và lọc chi tiết (giá, diện tích, phòng ngủ). | F01Status | buyer-tenant, broker | Must | observed: `moso.vn/` |
| FR-02 | Khoanh vùng khu vực địa lý trên bản đồ để tìm kiếm BĐS trong vùng lựa chọn. | F02MapSearch | buyer-tenant | Should | observed: `moso.vn/mua-ban-nha-dat` |
| FR-03 | Đăng tin rao bán/cho thuê BĐS với đầy đủ mô tả và hình ảnh. | F03PostListing | seller-landlord, broker | Must | observed: `moso.vn/quyen-loi-moi-gioi` |
| FR-04 | Kiểm duyệt và gắn nhãn "Xác thực" cho tin đăng (nhà thật, giá thật, địa chỉ thật). | F04Verification | admin-manager | Must | observed: `moso.vn/quyen-loi-moi-gioi` |
| FR-05 | Cung cấp phân tích AI về tính thanh khoản và nhu cầu thị trường cho từng BĐS. | F05AIInsight | buyer-tenant | Should | observed: `moso.vn/ban-nha-mat-tien...` |
| FR-06 | Tính toán và hiển thị điểm MOSO Score để xếp hạng uy tín môi giới. | F06BrokerRanking | broker | Should | observed: `moso.vn/moi-gioi-nha-dat` |
| FR-07 | Ước tính khoản vay thế chấp, số tiền trả hàng tháng và lãi suất. | F07LoanCalculator | buyer-tenant | Could | observed: `moso.vn/ban-nha-mat-tien...` |
| FR-08 | Đăng tin nhu cầu mua/thuê và kết nối trực tiếp trên bảng tin cộng đồng. | F09DemandMatching | buyer-tenant, seller-landlord | Should | observed: `moso.vn/` |

## 4. Non-Functional Requirements
| ID | Category | Phát biểu | Evidence |
| :--- | :--- | :--- | :--- |
| NFR-01 | Trust | Đảm bảo 100% tin đăng nhãn 'Xác thực' phải qua kiểm tra thực tế. | observed: `moso.vn/quyen-loi-moi-gioi` |
| NFR-02 | Security | Bảo mật thông tin cá nhân và dữ liệu BĐS theo chính sách quyền riêng tư. | observed: `moso.vn/chinh-sach-bao-mat` |
| NFR-03 | Usability | Hoạt động đồng bộ trên Web, iOS và Android. | observed: `moso.vn/tai-ung-dung` |
| NFR-04 | Performance | Thời gian phản hồi tìm kiếm bản đồ và AI Insight không quá 3 giây. | inferred (conf 0.9) |

## 5. Modules & Data Entities

### Modules
- **M01 Listing & Search Service**: Quản lý tin đăng và bộ lọc tìm kiếm.
- **M02 Geospatial & Map Service**: Xử lý dữ liệu bản đồ và khoanh vùng.
- **M03 Identity & Reputation Service**: **(Inferred)** Quản lý tài khoản và tính toán MOSO Score.
- **M04 Verification & Content Moderation**: **(Inferred)** Công cụ dành cho Admin để phê duyệt tin đăng.
- **M05 AI Analytics & Valuation Engine**: Động cơ phân tích dữ liệu thị trường và định giá.
- **M06 Finance Module**: Tính toán tài chính và lãi suất vay.

### Data Entities
- **E01 Tin đăng (Listing)**: id, title, address, price, area, status_verified.
- **E02 Người dùng (User/Broker)**: id, name, phone, email, role, moso_score.
- **E03 Dự án (Project)**: id, project_name, location, developer, status.
- **E04 Dữ liệu định giá AI (Valuation)**: **(Inferred)** listing_id, liquidity_score, demand_level, market_trend.

## 6. Ghi chú độ tin cậy
- **Yêu cầu quan sát trực tiếp**: 90% (Dựa trên các tính năng hiển thị trên website và chính sách công bố).
- **Yêu cầu suy luận**: 10% (Chủ yếu nằm ở các module quản trị nội bộ và cấu trúc thực thể dữ liệu ngầm để vận hành tính năng AI).