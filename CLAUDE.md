# CLAUDE.md

NTQ Asset Management — web frontend (internal company application).

## 0. Harness Claude Code (`.claude/`, viết tiếng Việt)

- **Mở Claude Code trong `frontend/`** (không phải thư mục cha `qlts/`) và chấp nhận hộp thoại trust một lần; nếu không, settings, hooks, rules, skills không được nạp.
- **Rules** (`.claude/rules/`): luôn nạp `agent-guardrails.md` (bí mật, `VITE_*` là công khai, token, hành động cần hỏi) và `workflow.md` (nguồn yêu cầu, git/MR, cỡ quy trình, cập nhật trạng thái); nạp theo path `api-contract.md` (backend là nguồn sự thật) và `ui-screens.md` (checklist màn hình).
- **Skills**: `implement-task` (một việc từ SRS tới MR), `review` (một lượt trước MR).
- **Subagents** (chỉ gọi từ main session): `reviewer` (opus, chỉ đọc, PASS/BLOCK), `feature-builder` (sonnet, một feature mỗi lần). Brief bằng ID, mục SRS, file, tiêu chí — không đưa kết luận; báo cáo của subagent là claim, phải tự kiểm lại.
- **Hooks** (`.claude/hooks/`, xem README, dùng chung với backend): chặn đọc file bí mật, ghi credential, commit/push lên `dev`/`main`, push tag, `--no-verify`, commit message sai chuẩn và trailer ghi công AI. Hook chặn = sửa hành động, không đi đường vòng.

## 1. Project status

- **Base scaffold: done.** App shell, sidebar, 8 placeholder routes, `lib/` foundation.
- **Auth: done, on the real API.** Google SSO (redirect flow), JWT access/refresh tokens with automatic refresh, route guard validated by `GET /auth/me`, account area in the sidebar, logout with confirmation.
- **i18n: done.** English (default) and Vietnamese with react-i18next, one translation folder per feature, language switcher in the header and on the login screen.
- **User management: done (read only).** List with search/filters/paging kept in the URL, detail with projects tab, under "Quản trị và phân quyền". Manual OPMS sync (POST + job polling). Pending: allocated devices (count column and tab) until the allocation module has an API.
- **Permission groups: done, on the real API.** Under "Quản trị và phân quyền" › "Quản lý nhóm quyền" (`/administration/permissions-group`, feature `user-groups`): list (search/role filters and paging in the URL; no status column, switch or filter; Member pinned, no delete; SUPERADMIN view only; what the SRS leaves out follows its mockup), create/edit pages (general info, asset classes, permission matrix from `GET /v1/identity/permissions/matrix`), detail (permissions tab read only, members tab with bulk assign/remove). Backend gaps and temporary choices: `docs/permissions/ghi-chu-trien-khai-fe.md`.
- **Units of measure: done, on the real API.** Under "Quản lý danh mục" › "Danh mục đơn vị tính": list with search/status filter/paging in the URL, create/edit modal (name + description, no unit code), activate/deactivate, delete. The code identifies a unit in the API paths but is never entered or shown.
- **Stock-in reasons: done, on the real API.** Under "Quản lý danh mục" › "Danh mục lý do nhập kho" (`/catalog/stock-in-reasons`): same screens as units (separate `stock-in-reason-*` files). Duplicate name: the backend answers 409 + `code: "IM003"`; its translated `detail` is shown under the name field (`problemOf` in `lib/api-client.ts`), no toast. Pending on the backend: the linked-assets check before delete (ALRT003).
- **Allocation reasons: done, on the real API.** Under "Quản lý danh mục" › "Danh mục lý do cấp phát" (`/catalog/allocation-reasons`): same screens as stock-in reasons; delete is refused up front (ALRT003) when the API marks the reason `isUsed`. Pending on the backend: duplicate name check (IM003).
- **Recall reasons: done, on the real API.** Under "Quản lý danh mục" › "Danh mục lý do thu hồi" (`/catalog/recall-reasons`): same screens as allocation reasons (separate `recall-reason-*` files), with the `isUsed` check before delete (ALRT003).
- **Locations: list (US1), add (US2), edit (US3), delete (US4) and status (US5), on the real API.** Under "Quản lý danh mục" › "Danh mục vị trí/khu vực" (`/catalog/locations`): cascading master-detail panels instead of the SRS tree table (asked by the user): Tòa nhà › Tầng › Khu vực side by side (`location-columns.tsx`, `location-panel.tsx`; 3 columns on desktop, 2 on tablet, stacked on a phone), each with its own scroll, loading, empty and error (retry) states. The three panels always show, the floor and area panels empty at first; selecting a building fills its floors, a floor its areas; the selection lives in the URL (`selectedBuilding`, `selectedFloor`, replace navigation) and is found again in the current rows, so another, filtered-out or deleted parent closes the panels after it. No paging UI: the building panel reads its buildings page by page while it scrolls (infinite scroll: `useLocationBuildingPages` = `useInfiniteQuery` on `GET /v1/catalog/locations?level=Building&page=&pageSize=`, 20 per request; an `IntersectionObserver` on the end of the list in `location-panel.tsx` reads the next page, no request while one runs, a loading indicator and a retry when it fails; pages are appended, each sorted by name, without duplicates; a selected building of the URL that is not read yet is read on until found, and a selected building or floor that is gone (deleted, old link) leaves the URL; the building filter reads its list when first opened). The floor and area panels list every child of the selected parent (loaded on select, `parentCode`) and scroll. Search/filters: every match is loaded with its `ancestors` and the result tree is built client side (`location-tree.ts`, `hooks/use-location-tree.ts`) and shown whole (all of it is already read; the floors that are only parents of matching areas are read in one `level=Floor` read, not one per building; a row whose status is not known yet shows "--" in place of its switch); a selected branch holding results shows them, when none is selected, the first building holding results and then its first floor holding results are selected by themselves, so the branches open down to the areas. Names sorted A → Z naturally (`Intl.Collator` numeric). Rows show the child count, the warehouse icon (areas) and the IT / GAD owners (floors). The add icon (`PlusCircleFilled`) in the title of each panel, the status switch and the edit / delete buttons are shown by permission (`LOCATION_PERMISSIONS`; there is no Thêm mới button). Add (`location-form-modal.tsx`): the icon of a panel opens the popup for that level alone (no level radio; the title names the level) and fills in the building / floor selected in the panels before it (not when none is selected, nor an inactive one: only active parents are offered); the level decides the fields and the body of `POST /v1/catalog/locations` (`CreateLocationRequest`: building `{name}`, floor `{name, parentCode: building, itOwnerCodes, gadOwnerCodes}`, area `{name, parentCode: floor, isWarehouse}`; the level is derived by the backend from the parent); IT / GAD owners picked with `location-owner-select.tsx` (`GET /v1/catalog/locations/owner-candidates?assetClass=It|Office&search=&page=&pageSize=`, paged, server search on Enter, next page read when the list scrolls; IT owner = `It`, GAD owner = `Office`, assumed). After a location is added (the popup closes as soon as the API answers: create does not wait for the lists to be read again), its building and floor are selected, every panel that holds it or one of its parents scrolls to that row whatever its scroll was (smoothly; a floor added to a building above the scrolled list scrolls the building list back up), and the new row takes the focus (`reveal`, `data-location-code`; the selection navigations carry `state.keepScroll` and the router's `scrollRestoration` skips them, or it would put the lists back where they were before the scroll; the building panel reads on page by page until it is found; a cancel gives the focus back to the icon or pencil that opened the popup, a save leaves it on the new row; the request to scroll expires after 15 s if the row never shows). Hủy asks ALRT002 (Common) before closing on add, with changes or not; on edit it closes at once (SRS US3); a click outside does not close the popup. Warehouse areas (Là kho ticked) add two blocks to the popup: Bộ phận phụ trách kho * + Người phụ trách kho * (`location-department-select.tsx`, `location-manager-select.tsx`, `GET .../locations/warehouse-manager-candidates?departmentCode=`; changing the department clears the manager) and Bộ phận chịu chi phí *; unticking hides and clears them; the three codes go in the body (`warehouseDepartmentCode`, `warehouseManagerCode`, `costDepartmentCode`) and the area card shows manager + cost department lines (`docs/catalog/ghi-chu-trien-khai-fe.md`). Edit (US3) reuses the same popup (`location` prop: level read only, values from the row and its `ancestors`; owners who left or are inactive stay, flagged; a warehouse still storing assets cannot be unmarked) and sends `PUT /v1/catalog/locations/{code}` (`UpdateLocationRequest`: the create fields, `parentCode` always (null for a building) and `version`; 409 = name taken, 412 = TST002). Delete (US4): the row's `childCount` refuses first (ALRT007, with the path and the child level), else the ALRT001 confirmation, then `DELETE /v1/catalog/locations/{code}?expectedVersion=` (409 = in use, ALRT003; 412 = TST002). Status (US5): the switch calls `POST /v1/catalog/locations/{code}/activate|deactivate?expectedVersion=`; deactivating a warehouse that stores assets is refused on the row's `storedAssetCount`, a location with children asks for confirmation first (`childCount`), the other refusals come from the backend.
- **Suppliers: done, on the real API (SRS v2).** Under "Quản lý danh mục" › "Danh mục nhà cung cấp" (`/catalog/suppliers`, `supplier-*` files, SRS `docs/catalog/nha-cung-cap-v2.md`; v1 `nha-cung-cap.md` kept for reference): list STT / Mã / Tên / Đầu mối liên hệ / Số điện thoại / Email, search covers name, contact, phone, email; no status (no filter, column, toggle or activate/deactivate API). Mã nhà cung cấp * is entered on create (≤ 20, upper case, letters, digits and `. - / _`; other characters are not typed) and read only on edit; since the code may hold `/`, the supplier API paths use its `id` (`GET/PUT/DELETE /v1/catalog/suppliers/{id}`; other features still send `supplierCode`); a duplicate code (409 IM003) goes under the code field, names may repeat. Hủy closes at once, no ALRT002 (SRS). Phone (≤ 20, digits only) and email formats are checked on the FE with the backend rules (IM004). Delete: ALRT001 (names the supplier) first, then the backend refuses a supplier linked to an asset that still exists (409 ALRT003, its `detail` names the supplier). Dropdowns elsewhere use `activeSupplierOptionsQueryOptions` (`GET /v1/catalog/suppliers/options?isActive=true`, open to every user; every supplier is active since v2).
- **Program Code: done, on the real API.** Under "Quản lý danh mục" › "Danh mục Program Code" (`/catalog/program-codes`, `program-code-*` files): same screens as stock-in reasons; Hủy asks ALRT002 like the other catalog popups (QA request; the SRS says it closes at once), ALRT001 does not name the code (QA request), a used Program Code (`isUsed`) cannot be deleted (ALRT003). The API has no PO numbers yet (SRS: search by PO, PO tags).
- **ACC Units: done, on the real API.** Under "Quản lý danh mục" › "Danh mục ACC Unit" (`/catalog/acc-units`, `acc-unit-*` files, SRS `docs/catalog/acc-unit.md`): same screens as units (Tên ACC Unit + Mô tả, create/edit popup). Search covers the name only (backend, asked by the user; placeholder "Tìm theo tên ACC Unit"). Edit: the name is shown read only and not sent (`UpdateAccUnitRequest` = description + version), the button reads Xác nhận (create: Lưu thông tin). Hủy always asks ALRT002, on create and edit. Xóa is hidden while the ACC Unit is linked to an asset that still exists (`isUsed`, SRS US1); ALRT001 names it; the backend refuses again on delete (409 ALRT003, its `detail` shown).
- **Assets: list, create, detail, edit, delete, warehouse transfer, lost report, on the real API.** Under "Quản lý tài sản" › "Danh sách tài sản" (`/assets/list`, feature `assets`, SRS `docs/Asset/danh-sach-tai-san-v3.md`; v1 `Danh-sach-tai-san.md` and v2 kept for reference, never edit any). SRS v3 replaces Cập nhật hàng loạt by Chuyển kho and Báo mất (list buttons on checked rows, shown by the lookups `asset.warehouse-transfer` / `asset.lost-report` (= `asset.asset.update` or the former `asset.warehouse-transfer.create` / `asset.lost-report.create`)); the checked rows (antd keeps those of other pages) are checked before the popup: Chuyển kho needs every asset Available, else Alert `messages.notInWarehouse`; Báo mất refuses LostOrCancelled / Disposed, else Alert `messages.notInSystem`. Chuyển kho popup = Kho * only (IM002; Trạng thái/Vị trí struck out in v3, the backend's optional `locationCode`/`status` are not sent) → `POST .../warehouse-transfers`; Báo mất popup = Lý do Mất * (text area ≤ 5000, IM001) → `POST .../lost-reports`; both all or nothing, the backend's other refusals (Chờ sửa chữa / Chờ thanh lý for Báo mất, reserved assets) shown from its `detail` (agreed with the user: the FE checks only what the SRS lists). The movement content "Mất: lý do" comes from the backend. SRS v2 on create/edit: no cost legal entity/department; Pháp nhân sở hữu = Thuộc NTQ (pháp nhân, Bộ phận sở hữu preset to GAD = backend `Asset:Defaults`, ACC Unit) or Khách hàng (customer name, required); codes "XXXXYYYYY" without "_" (old "XXXX_YYYYY" codes still parsed, `asset-form.ts`); Tên tài sản lists non-consumable models only, "Thêm mới nhanh" opens the catalog Tên tài sản form in a popup (`asset-model-quick-create.tsx`, catalog create permission); rows grouped as Thông tin mua hàng (+ Program Code, File hóa đơn = one file, purpose `asset-document`) / nhập kho / sử dụng-khấu hao, Mã column fixed left, Mô tả per row (model's Mô tả cấu hình, editable); a code taken (409 IM003) asks to get new codes from `code-suggestions` and save again. Edit: same blocks, Danh sách linh kiện as a table (`asset-components-table-input.tsx`), Kho read only; `isEditRestricted` locks Mã, Tên tài sản, ownership, a set ACC Unit and Thời gian khấu hao, and the components unless the asset is Available. Detail: ACC Unit, Program Code, customer name; Owner Type left the ownership block (movements column pending on the API), Phân loại tài sản / Dự án / Lịch sử tình trạng pending on the API. List: only the "Danh sách tài sản" tab is built (the other three show "Đang phát triển"), search + multi-select filters and paging in the URL, row checkboxes, delete hidden when `canDelete` is false; "Bộ phận phụ trách" column from `assetClass`, filter sent as `assetClasses`; "Người sử dụng/quản lý" shows the name, then "Đơn vị - role" (employees only). Import (`asset.asset.import`, `asset-import-modal.tsx`, SRS `docs/Asset/import-export-assets.md`): Tải file mẫu is a list button next to Import (`GET .../import-template`, one template for IT and Admin); popup "Import tài sản từ Excel" step 1 = one .xlsx (name, size, remove; errors of the file-level table, the FE ones and the backend `detail`, shown under the file area) (≤ 2MB, IM005/IM006 on the FE), `POST .../imports` multipart with an `Idempotency-Key`; step 2 = summary (rows, Thêm mới / Cập nhật), success and error/warning notices, Tải file kết quả (`GET .../imports/{batchCode}/result-file`, when `hasResultFile`) and Xem tài sản vừa import (list `?importBatch=` → `importBatchCode`, shown as a closable tag under the filters). Export (`asset.asset.export`): `POST /v1/asset/assets/export` opens the popup "Xuất danh sách tài sản" (`asset-export-modal.tsx`: Phạm vi xuất = "Tài sản đã chọn" (only with checked rows, then the default; body `assetCodes`) or "Tất cả tài sản theo bộ lọc hiện tại" ({N} = totalCount of the list query; the list query without paging), the applied tab + filters by name, the SRS note), Xuất Excel → .xlsx saved by `lib/download.ts` + TST001; the backend keeps to the user scope and adds the value columns only with `asset.asset.view-value`. QR scan (US4, `/assets/scan`, feature `assets`, guard lookup `asset.qr-view` (= `asset.asset.view`); no button on the list (removed at the user's request, phones use `/mobile/scan`) nor sidebar item: reachable by URL only): the camera (`@yudiel/react-qr-scanner`) or a picture (`barcode-detector`, `qr-reader.ts`; the ZXing .wasm ships with the app) gives the text of the QR, sent untouched as `POST /v1/asset/assets/qr-scans { qrContent }`. The QR of an asset holds an encrypted token (`Q1.…`), not the code: only the backend reads it, so the frontend never derives a code from it. 200 = result modal (Mã, Tên, Trạng thái, Người đang giữ/Phòng ban = holder, else the holder's department, `--` without a holder, Vị trí, Mô tả tài sản), 404 = toast TST007. Cameras need HTTPS (localhost is fine). In tem QR (lookup `asset.qr-print` = `asset.asset.export`, needs checked rows, at most 500 = TST006): `POST /v1/asset/assets/qr-labels` → PDF opened in a preview modal (`asset-qr-label-preview-modal.tsx`, SRS QR US3: iframe + Tải về / In; the detail header's In tem uses it too) (the backend skips assets without a QR; the blob error body is read back as JSON for the reason). Create (`/assets/list/new`): Tên tài sản picked from `asset-model-options` (active models of the user's asset classes); Nhóm lớn / Nhóm nhỏ / Loại / Dạng tài sản are shown from the chosen model, not picked (`asset-model-classification.tsx`); codes from `code-suggestions` (by model), rows synced with Số lượng nhập, live depreciation (`depreciation.ts` mirrors the backend), components picker. Edit: Mã and Tên tài sản are not in Thông tin chung, they show in the header next to the images like the detail (never edited: the backend keeps the code and its QR); the classification comes from the asset's own model. Detail (`/assets/list/$assetCode`): info blocks, QR (blob; Tải QR in its preview), Người sử dụng/quản lý hiện tại (name + role; Level pending on the backend `AssetOwnerDto`), tabs components / movements / change logs / inventory history (`stocktake-histories`, with Tình trạng) / QR scans (`GET .../qr-scans`, shown only with lookup `asset.qr-view`: Thời gian, Người thao tác = name then "Vai trò - Level - Đơn vị - Khối"). Edit (`/assets/list/$assetCode/edit`). Images: kept in the browser, checked on Xác nhận (IM005/IM006); create uploads them to `POST /v1/files/temp` (purpose `asset-image`) and sends `items[].imageFileTokens` (one token, one row; Nhân bản copies the images, not the components, the files are uploaded once per row; the last row cannot be removed); edit uploads the new ones the same way first (a failed upload stops the save), sends them as `imageFileTokens` in the PUT, then `DELETE .../images/{imageCode}` for the removed ones. Nhà cung cấp: one select per row on create (`items[].supplierCode`, copied by Nhân bản), one field on edit (`supplierCode`; empty = none; the asset's inactive supplier stays in the list), the name on the detail (`supplier`, chosen by the backend: always the current catalog name, SRS suppliers v2); edit sends the edited code as `code` (the backend does not take it yet). Dạng tài sản is not required on the FE (SRS), the backend answers its own error. Movements show the sender/receiver name, then "Vai trò - Level - Đơn vị - Khối".
- **Movement history (Lịch sử luân chuyển): list + Export Excel, on the real API.** Under "Quản lý tài sản" › "Lịch sử luân chuyển" (`/assets/movements`, feature `asset-movements`, guard `asset.transfer-history.view`; texts in the `assets` namespace under `movementHistory`). `GET /v1/asset/movements` (search on asset code/name/serial, `departmentCodes` = department of the sender or the receiver, `types` = reason, `from`/`to`), filters and paging in the URL; "Người chuyển/nhận" = "Tên - Phòng ban - Role" (a warehouse name when there is no person: stock-in, warehouse transfer); a row opens the asset detail only when the user also has `asset.asset.view`. Export Excel runs in the background: `POST /v1/asset/movements/export` with the current filters answers 202 + job, the page polls `GET /v1/jobs/{id}` every 2s (progress toast), then `GET /v1/asset/movements/exports/{jobId}/file` returns a .zip of several .xlsx (50,000 rows each), saved by `lib/download.ts`; the file expires on the server after about a day. The reason filter offers every `assetMovementType` (the SRS list leaves out "Found", which the backend records).
- **My assets (Tài sản của tôi): list + detail, read only, on the real API.** Under "Quản lý tài sản" › "Tài sản của tôi" (`/assets/my-assets`, feature `assets`, guard `asset.my-asset.view`, SRS `docs/Asset/tai-san-cua-toi.md`; texts under `myAssets`). `GET /v1/asset/my-assets`: the backend keeps only the in-use assets held by the user. List (agreed with the user): no tabs, no buttons, no checkboxes, no edit/delete; filters = search, Tên tài sản, Loại tài sản (the only ones the API takes; options from the catalog `.../options` endpoints, open to every user); columns STT, Mã, Tên, Loại, Nhóm lớn, Nhóm nhỏ, Phòng ban quản lý, Trạng thái, Xem chi tiết (no Bộ phận phụ trách: not in the DTO; no Người sử dụng: always the user). Detail (`/assets/my-assets/$assetCode`): follows the SRS text, not its mockup (no "Thông tin bàn giao" block): Thông tin chung + Thông tin sở hữu/Sử dụng shared with the asset detail (`asset-detail-sections.tsx`), no stock-in / depreciation blocks, the 5 tabs read `/my-assets/{code}/...` (`source="mine"` on the tabs and the QR; the backend keeps the rows the user is part of); the QR scans tab always shows.
- **Stock (Kho & Tồn kho): done, on the real API.** Under "Quản lý tài sản" › "Kho & Tồn kho" (`/assets/stock`, feature `stock`, guard and menu `asset.stock.view`): warehouse list (`GET /v1/asset/stocks/warehouses` + `/summary`; search/building filter (`buildingCode`)/paging in the URL; row = name + `locationPath`) and stock detail (`/assets/stock/$warehouseCode`: `GET .../warehouses/{code}` for the header and boxes, `GET .../warehouses/{code}/items` for the two-level asset type › asset name table, paged by asset type; search/asset type (`assetTypeCodes`)/condition (`conditions`) filters in the URL; boxes of the unselected conditions dimmed, and their columns forced to 0 on the client with the total = sum of the selected ones). Filter options from the open options endpoints, every page read: buildings `GET /v1/catalog/locations/options?level=Building`, asset types `GET /v1/catalog/asset-types/options` (all types, the API has none per warehouse). Conditions are the local enum `stockCondition` (`Ready`/`Broken`/`PendingDisposal`, backend `StockCondition`, `Broken` = "Chờ sửa chữa" in the new SRS; move it to `ApiEnums` if `/v1/lookups/enums` serves it). Recalled assets not stocked in yet (new SRS US1/US3): box "Thu hồi chưa về kho" from `summary.recalledTotal`; the rows "Thu hồi chưa về kho – Tài sản IT / Admin" (`GET /v1/asset/stocks/recalled?search=`, name and description from the backend, tag "Chưa về kho", no row number, the building filter does not apply) head page 1 only, so the list's paging is a `Pagination` under the table; they open `/assets/stock/recalled/$assetClass` (US3: `GET .../recalled/{assetClass}` + `/items`, same filters and tree table as the stock detail, title = the backend name, no "as of" line, asset type count or Linh kiện/Tiêu hao tags, as the SRS says).
- **Unencoded assets (Tài sản không mã): list, create, detail, batch edit / delete, warehouse transfer, lost report (US1–US7), built on the API, not yet tried in a browser.** Under "Quản lý tài sản" › "Tài sản không mã" (`/assets/consumables`, feature `consumables`, namespace `consumables`, guard and menu `asset.consumable.view`, SRS `docs/Asset/tai-san-khong-ma-v2.md`: v2 adds Đơn vị chịu chi phí on create / batch edit / transfer rows, the batch tab and Owner Type). A row = one consumable Tên tài sản (identified by its code); create posts one stock-in batch per warehouse row; after a create or a batch edit the page always opens the detail (agreed with the user). Decisions and backend gaps: `docs/Asset/ghi-chu-trien-khai-fe-tai-san-khong-ma.md`.
- **Stocktake check (Thực hiện kiểm kê, US1–US4): built, on the real API.** Web `/stocktake/perform/self|committee`, mobile `/mobile/inventory-member|committee` (feature `stocktake` + `mobile`, SRS `docs/stocktake/SRS_conduct-stocktake (2).md`); one screen per mode (`Self`/`Committee`) opened by `GET /v1/stocktake/check-availability` (also hides the menu item and the mobile buttons). No permission code (backend design).
- **Stocktake sessions (Đợt kiểm kê): list (US1), create (US2), edit (US4) and detail (US5.1/5.2), on the real API.** Under "Kiểm kê" › "Đợt kiểm kê" (`/stocktake/sessions`, feature `stocktake`, SRS `docs/stocktake/stocktake-session.md`). List: `GET /v1/stocktake/sessions` (`statuses`, `from`, `to`, `leaderCode`, `search`, `page`, `pageSize`), guard and menu `stocktake.period.view`; leaders filter from `GET /v1/stocktake/sessions/leader-options`; search, filters and paging in the URL; statuses come from the backend enum `stocktakeSessionStatus` (Draft … Closed, Cancelled); "Chốt" also needs `canClose`. Create (`/stocktake/sessions/new`): `POST /v1/stocktake/sessions` (`allowSelfCheck`, `members[{ userCode, isLeader }]`, `submit`), guard and "Tạo đề xuất" button need `stocktake.period.create`; there is no scope any more (the backend removed it from every endpoint: no form field, list column or detail block); "Thành phần tham gia" is a required radio (self-check or board, never both; the board table shows only for "Ban kiểm kê", needs at least one member, and the other option's data is not sent); each board row left without an employee shows IM001 under its own select (the field's single message under the table is hidden; a board with no row shows it under the table); the board's employees come from `GET /v1/stocktake/sessions/member-candidates` (paged, every page read; lookup `stocktake.member-candidate`). Detail (US5.1/5.2): `GET /v1/stocktake/sessions/{code}` (guard `stocktake.period.view`; 404 shows the not-found result). Layout by status: `Closed` = US5.2 (tabs: Thông tin chung + six report tabs), every other status (Cancelled too, until the BA decides, BA-1) = US5.1 (no tabs). The overview (`SessionOverview`) has general info (name, dates and "Thành phần tham gia kiểm kê" = Member tự kiểm kê / Ban kiểm kê), the progress block (`stocktake-progress-stats.tsx`: ring from the backend `checkedPercent`, 0–100, up to two decimals; rows total to check, total checked, lost, and, only for self-check sessions, "Số lượng member kiểm kê" = `memberCount / activeMemberCount` with the italic note "(Đã tham gia / Tổng số thành viên)" and `memberCompletedPercent` (also up to two decimals); TODO(stocktake): confirm with the backend which of `memberCount` / `activeMemberCount` is the joined one, the note puts "joined" first; `foundCount` is not shown, the SRS has no such statistic) and then who takes part, chosen by `allowSelfCheck`: self-check = "Danh sách member" from `holders` (a `PagedResult`: the detail endpoint takes `page` / `pageSize` for it, the paging state lives in the page with `useReportPaging`, 10 per page by default, and `stocktakeSessionQueryOptions(code, paging)` keeps the previous page on screen; seat location and 4 counts), otherwise the board from `members` (`stocktake-detail-tables.tsx`; progress is only `checkedCount` in US5.1, plus mất mã / mất once Closed). The six report tabs of US5.2 are all built (the last one, "Member không kiểm đủ", only for self-check sessions); every "Tải về" (Excel/PDF) has no API yet (the button is disabled with that tooltip). Tab "Báo cáo" (`stocktake-summary-report-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/summary` (`stocktake.period.view`; `{ showStock, rows[], total }`), table with Nhóm tài sản (label from the `assetClass` enum, the raw value when unknown) / Phân loại / Tên tài sản, Số lượng quản lý, Đang sử dụng, Tồn kho (only when `showStock`), Chờ thanh lý, Thất thoát, Sửa chữa/Bảo hành; consecutive rows with the same group (and type) are merged like the SRS example, and the `total` row closes the table (label "Tổng" is self-composed). The SRS example also shows a "Thực tế kiểm kê" column that the API does not have, so it is not shown. Tab "Báo cáo tài sản IT" (`stocktake-it-report-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/it` (`{ rows[], total }`), columns Tòa nhà/Tầng, Thời gian kiểm kê (`from - to`), Số tài sản, Đã kiểm kê, Tỉ lệ (`rate` shown as is with `%`, 0–100 like `checkedPercent`, confirmed by the team), Còn lại, Xác nhận còn, Mất/Chưa thấy, Tài sản không mã, then the `total` row (label "Tổng", self-composed). Tab "Báo cáo tài sản Admin" (`stocktake-admin-report-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/admin` (`{ rows[], total }`), columns Hạng mục, Số lượng cần kiểm kê, Số lượng đã kiểm kê, Số lượng chưa kiểm kê, Tỉ lệ (`rate`, 0–100, with `%`), then the `total` row (the SRS has no total row for this tab; the API gives one, label "Tổng" self-composed). Tab "Danh sách tài sản bị mất" (`stocktake-lost-assets-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/lost-assets?page=&pageSize=` (paged, the paging is kept in the tab, not in the URL; no search or sort), columns Mã tài sản, Tên tài sản, Nhóm tài sản lớn, Nhóm tài sản nhỏ (the SRS says "lớn/Nhỏ"; two columns like the asset list), Mã nhân sự, Tên nhân sự, Giá trị còn lại, Giá trị mua vào, Giá trị đền bù (`formatMoney`), Ngày mua, Email nhân sự. Tab "Danh sách tài sản mất mã" (`stocktake-label-lost-assets-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/label-lost-assets?page=&pageSize=` (paged like the lost assets tab, `useReportPaging`), columns Mã tài sản, Tên tài sản, Nhóm tài sản lớn, Nhóm tài sản nhỏ, Mã nhân sự, Tên nhân sự, Vị trí nhân sự, Email nhân sự; besides "Tải về" the SRS has a PDF of the QR codes of the list ("Tải PDF", self-composed label), disabled like the other downloads. Tab "Member không kiểm đủ" (`stocktake-incomplete-members-tab.tsx`): `GET /v1/stocktake/sessions/{code}/reports/incomplete-members?page=&pageSize=` (paged, `useReportPaging`), columns Mã nhân sự, Tên nhân sự, Vị trí nhân sự, Email nhân sự, "Số lượng kiểm kê/Số lượng đang sử dụng" shown as `checkedCount/totalAssets`; only "Tải về" (SRS: Excel). All the report tabs share `stocktake-report-parts.tsx` (card with the disabled "Tải về" button, and the bordered table with the bold total row). The tab names follow the SRS tab list (its later headings word some differently). Edit (`/stocktake/sessions/$sessionCode/edit`): loads the same endpoint (always refetched on open and the form waits for that answer, never for a cached one, since the form takes its initial values once), `PUT /v1/stocktake/sessions/{code}` with the same body plus `version` (412 reloads through the shared interceptor; create and edit only mark the session queries stale, the member candidates have their own key), only a Draft or Rejected proposal opens (404 and load errors have their own message; dates the pickers no longer allow open empty), the board keeps the members that are no longer candidates, guard and the row "Sửa" button need `stocktake.period.update`; same form as create. When Save fails validation, `onFinishFailed` scrolls to and focuses the first invalid field in screen order (name, dates, participants, board; the board goes to its first row without an employee, or "Thêm dòng"), not antd's `scrollToFirstError`. Delete: `DELETE /v1/stocktake/sessions/{code}?expectedVersion=` after the ALRT001 confirm, only a Draft, button needs `stocktake.period.delete` (a user without the permission does not see the "Xóa" or "Sửa" button). Cancel by hand: row button "Hủy" for Approved sessions only (SRS US8) with `canCancel`, row button "Gia hạn" (US7) for InProgress sessions with `canExtend`: popup (`stocktake-extend-modal.tsx`) with the old end date (read only) and the new one (after it), Xác nhận asks ALRT004 then `POST /v1/stocktake/sessions/{code}/extend` with `{ newEndDate, version }`, needs only `stocktake.period.view`, Hủy asks ALRT002; the list flags `canClose`, `canExtend` and `canCancel` are the backend's "board leader" checks, `POST /v1/stocktake/sessions/{code}/cancel?expectedVersion=` after a confirm, needs only `stocktake.period.view` (who may cancel is the row's `canCancel`, the board leader); the 0h status changes of the SRS are the backend's job, including the rule for self-check sessions (InProgress → Closed at end date + 5), so the frontend has nothing to do for them. Submit ("Gửi duyệt", Draft or Rejected): `POST /v1/stocktake/sessions/{code}/submit?expectedVersion=` after the SRS question "Bạn có chắc chắn muốn gửi duyệt đề xuất này?", needs `stocktake.period.update` (hidden without it). Approve ("Duyệt", Pending approval): `POST /v1/stocktake/sessions/{code}/approve?expectedVersion=` after the SRS question "Bạn có chắc chắn muốn duyệt đợt kiểm kê?", needs `stocktake.period.approve` (hidden without it). The popup (`stocktake-review-modals.tsx`) has Hủy, Từ chối and Xác nhận; Từ chối opens the "Từ chối đợt kiểm kê" popup (Lý do từ chối required, IM001, at most 5,000 characters with a counter, the SRS common limit for a text area; its Hủy asks ALRT002 like the other popups) that calls `POST /v1/stocktake/sessions/{code}/reject` with `{ reason, version }` (same permission). Close ("Chốt", InProgress with `canClose`, board leader): `POST /v1/stocktake/sessions/{code}/close?expectedVersion=` after the SRS US6 popup "Xác nhận chốt đợt kiểm kê?" (Xác nhận / Hủy), needs only `stocktake.period.view`; the leader-only rule, self-check sessions following the schedule and the check that no asset is still being counted ("Đang kiểm kê") are the backend's.
- **Mobile mode (screen < 768px): home + QR scan, on the real API.** `AppLayout` sends a phone to `/mobile` (feature `mobile`, `MobileLayout`: logo, language, account; no sidebar, no breadcrumb) and a wider screen away from `/mobile/*` to `/dashboard`. Home (`/mobile`, SRS `docs/mobile/scan-qr-mobile.md`): the three SRS buttons only; "Member thực hiện kiểm kê" (`/mobile/inventory-member`) and "Ban kiểm kê thực hiện kiểm kê" (`/mobile/inventory-committee`) open "Đang phát triển" (no screen nor API yet), "Quét QR tra cứu" (`/mobile/scan`, lookup `asset.qr-view`, hidden without it) scans continuously (same `POST .../qr-scans` as the web page, `useScanAssetQr`). A valid QR opens a "Thông tin tài sản" screen (same fields as the web modal, Mô tả tài sản included), not the SRS modal (asked by the user), from the scan answer only, with Đóng and no link to the web detail (asked by the user); the scanner stays mounted and paused under it. The code just closed, or just refused (TST007), is ignored for 2s. Camera refused / missing: ALRT006 with Thử lại (remounts the scanner; wording from the user: `common.md` uses ALRT006 for another message).
- **Catalog list screens** all keep search/status filter/paging in the URL (`<entity>-list-search.ts` + route `validateSearch`), so reload, Back and the breadcrumb keep the filters.
- **Enums: done.** Backend enums from `GET /v1/lookups/enums` plus frontend-only enums, behind one `useEnum` hook (see §8).

Requirements live in `docs/` (SRS, `common.md`, and per-module specs such as `docs/catalog/`). Do not build features beyond what is requested or specified there.

## 2. Tech stack

- Node.js 20+ and **npm**
- Vite + React + TypeScript 7 (strict mode)
- TanStack Router with **file-based routing** via `@tanstack/router-plugin` (Vite plugin)
- TanStack Query
- Tailwind CSS v4
- Ant Design v6 (`antd`) for UI components; the app shell uses antd `Layout` (`Sider`, `Header`, `Content`), `Menu` and `Drawer`
- Axios
- antd `App` context (`App.useApp()`) for `message` toasts and `modal` confirmations
- i18next + react-i18next for translations (Vietnamese and English)
- lucide-react for icons
- oxlint (shipped by the Vite template, config in `.oxlintrc.json`) + Prettier with `prettier-plugin-tailwindcss`

Do not install these until a feature needs them: Zustand, React Hook Form, Zod, any test framework.
Do not add other dependencies without a clear reason.

## 3. Project structure

```text
docs/                       # SRS and task notes (excluded from Prettier, never reformat)
public/
  NTQ-logo.webp             # brand logo (login screen + sidebar)
src/
  components/
    layout/
      app-layout.tsx        # antd Layout: Sider (desktop) or Drawer (mobile) + header + <Outlet />; redirects to /login when the session ends
      app-sidebar.tsx       # logo, antd Menu built from config/navigation.ts, UserMenu in the footer
      app-header.tsx        # sidebar toggle + breadcrumb (every matched route's staticData.titleKey; groups as text, last = page h1) + LanguageSwitcher
    antd-provider.tsx       # StyleProvider (CSS layer) + ConfigProvider (theme, locale from i18n) + antd App
    brand-logo.tsx          # NTQ logo image
    filter-bar.tsx          # FilterBar: one-row filter bar (search + main filters + "Bộ lọc" panel + clear), tags for applied panel filters; use it for every list filter
    filter-select-props.tsx # filterSelectProps(label, 'row' | 'panel'): label as Select prefix, widths
    integer-input.tsx       # SRS common Numeric (Integer/Currency): digits only, no leading zero, 1,000,000 display, 0 → 1e12 by default; use it for every number field
    language-switcher.tsx   # VI/EN dropdown (header + login screen)
    not-found.tsx           # 404 page (root notFoundComponent)
    page-placeholder.tsx    # shared "under construction" content
  config/
    navigation.ts           # sidebar items: labelKey, path, icon, children
  features/
    auth/
      api/
        auth-endpoints.ts   # endpoint paths (relative to VITE_API_BASE_URL)
        auth-api.ts         # Google login URL, me, logout, token refresh (single flight, cross-tab lock)
        auth-interceptors.ts # Axios: Bearer + X-Lang headers, refresh and replay once on 401
      components/
        login-page.tsx      # login screen
        auth-callback-pending.tsx # loading screen while /auth/callback is processed
        user-menu.tsx       # sidebar account area + logout confirmation
        google-icon.tsx
      hooks/
        use-google-login.ts # full-page redirect to the Google login URL
        use-login-error-toast.ts # shows ?error=TST003 on /login, then clears it
        use-logout.ts
        use-permissions.ts  # can(code): permission of the signed-in user (from /me); canLookup(name): may read a permission-gated lookup (location tree/owners, users, permission matrix; /me `lookups`, decided by backend CatalogLookups/IdentityLookups). Master-data dropdowns use GET .../options, no check
      has-permission.ts     # route guards for beforeLoad: hasPermission(queryClient, code), requirePermission (throws ForbiddenError → 403 page)
      auth-callback.ts      # URL fragment parsing for /auth/callback (tokens) and /login (#error=)
      auth-tokens.ts        # token pair store: one cookie per field, synced across tabs
      types.ts
    lookups/
      api/
        lookup-endpoints.ts # GET /v1/lookups/enums
        lookup-api.ts       # enums query (one cache entry per language, X-Lang), refetch on language switch
      components/
        enum-select.tsx     # antd Select filled from an enum (`exclude` to hide values)
        enum-label.tsx      # translated label of one value
      hooks/
        use-enum.ts         # items + getLabel for an API or local enum
      types.ts              # ApiEnums (mirror of backend enums), EnumName, EnumValue
    catalog/
      api/
        unit-endpoints.ts   # /v1/catalog/units (list/create, {code}, activate, deactivate)
        unit-api.ts         # query keys + query options + mutations' request functions
      hooks/use-unit-mutations.ts # create, update, delete, (de)activate; refresh the lists
      components/
        units-list-page.tsx # filters + table + form modal; search state in the URL
        unit-filters.tsx    # search, status (local enum activeStatus → isActive)
        units-table.tsx     # status switch, edit/delete actions
        unit-form-modal.tsx # create/edit: name, description
      unit-list-search.ts   # validateSearch of the list + defaults → API query
      permissions.ts        # mirror of backend CatalogPermissions codes
      stock-in-reason-*     # stock-in reasons (/v1/catalog/stock-in-reasons): same layout as the unit files
      location-*, locations-* # locations (/v1/catalog/locations): cascading panels, `location-tree.ts` builds the search result tree
      allocation-reason-*   # allocation reasons (/v1/catalog/allocation-reasons): same layout as the stock-in reason files, incl. `allocation-reason-list-search.ts`
      recall-reason-*       # recall reasons (/v1/catalog/recall-reasons): same layout as the allocation reason files, incl. `recall-reason-list-search.ts`
      program-code-*        # Program Code (/v1/catalog/program-codes): same layout as the stock-in reason files, incl. `program-code-list-search.ts`
      supplier-*, suppliers-* # suppliers (/v1/catalog/suppliers): same layout as the stock-in reason files, incl. `supplier-list-search.ts`
      types.ts
    files/                  # upload: pick → POST /v1/files/temp (one request per file, parallel) → form submits tokens
      api/file-api.ts       # uploadTempFile(purpose, file, { signal, onProgress })
      hooks/use-upload-temp-file.ts
      components/temp-file-upload.tsx # antd Upload for Form.Item (value TempFile[]): SRS count/type/size checks, progress, image preview
      upload-policy.ts      # mirror of backend UploadPolicy (image, document)
      types.ts              # TempFile, FilePurpose (backend <Module>FilePurposes names)
    departments/
      api/department-api.ts # GET /v1/identity/departments/options/tree (department tree-select)
    stock/
      api/
        stock-endpoints.ts  # /v1/asset/stocks/warehouses (list, summary, {code}, {code}/items) + filter options
        stock-api.ts        # query keys + query options
      components/           # list page, detail page, filters, tables, summary card, count cell
      permissions.ts        # asset.stock.view
      stock-counts.ts       # condition order, count fields, colours, onlyConditions (condition filter)
      stock-list-search.ts  # validateSearch of the list and the detail + defaults → query
      types.ts
    consumables/            # Tài sản không mã (/v1/asset/consumables, /v1/asset/consumable-batches)
      api/                  # endpoints, query keys + options, requests
      components/           # list page + filters + table, create page, batch edit page, detail page + 4 tabs, batch detail / transfer / lost popups
      hooks/use-consumable-mutations.ts
      consumable-list-search.ts # validateSearch of the list + defaults → query
      consumable-depreciation.ts # mirror of the backend ConsumableDepreciation (1 month, no 1.0655 factor)
      consumable-form.ts, consumable-files.ts, permissions.ts, types.ts
    users/
      api/
        user-endpoints.ts   # /v1/identity/users (list, filter-options, {code}, {code}/projects), /v1/identity/opms-sync (GET status, POST start), /v1/jobs/{id}
        user-api.ts         # query keys + query options
      components/
        users-list-page.tsx # sync bar + filters + table; search state in the URL
        user-filters.tsx    # search, department tree, work area, role, contract type, status (default Active), start date
        users-table.tsx     # row click / code link → detail
        opms-sync-bar.tsx   # last sync + "Đồng bộ từ OPMS" (confirm, POST, poll the job, result toast, reload)
        user-detail-page.tsx # summary header + tabs (devices: placeholder, projects)
        user-projects-table.tsx
        user-status-tag.tsx # Active green, NonActive grey, Terminate red
        missing-on-opms-icon.tsx
      permissions.ts        # mirror of backend IdentityPermissions user codes
      user-list-search.ts   # validateSearch of the list + defaults → API query
      types.ts
    user-groups/
      api/user-group-api.ts # /v1/identity/user-groups (list, {code}, employees, assignable-users) + /v1/identity/permissions/matrix
      hooks/use-user-group-mutations.ts
      components/           # list page, form page (create/edit), detail page, permission-matrix, members tab, assign modal
      permission-matrix-codes.ts # codes shown in the matrix
      permissions.ts        # mirror of backend IdentityPermissions user group codes
      user-group-list-search.ts
      types.ts
  i18n/
    index.ts                # i18next init, language per tab (sessionStorage) shared with the open tabs (localStorage + open tab list) and <html lang>
    resources.ts            # registers every namespace; NAMESPACES, TranslationKey types
    i18next.d.ts            # typed keys (Vietnamese files are the source of truth)
    locales/
      common/{vi,en}.json   # shared texts: app name, actions, language, layout, 404, placeholder
      navigation/{vi,en}.json # sidebar labels (also used as page titles)
      auth/{vi,en}.json     # login, callback, user menu, messages (TST003, ALRT005)
      catalog/{vi,en}.json  # catalog screens: units, stock-in reasons, allocation reasons, Program Code
      enums/{vi,en}.json    # frontend-only enums (not served by the API)
      files/{vi,en}.json    # upload messages (SRS common: count, type, size, TST005)
      users/{vi,en}.json    # user list and detail
      stock/{vi,en}.json    # warehouse stock list and detail
      user-groups/{vi,en}.json # permission groups
  lib/
    api-client.ts           # shared Axios instance (arrays sent as repeated keys for ASP.NET)
    paging.ts               # PageQuery, PagedResult, page sizes, row number
    format.ts               # DD/MM/YYYY (HH:mm) formatting, "--" for empty values
    query-client.ts         # shared QueryClient
    env.ts                  # typed access to import.meta.env
    theme.ts                # antd theme config (brand color, layout tokens)
    utils.ts                # cn() class name helper
  routes/
    __root.tsx              # router context (QueryClient), staticData typing, not-found
    index.tsx               # redirects to /dashboard
    login.tsx               # public; redirects to /dashboard if already signed in
    auth/
      callback.tsx          # public; backend redirects here after Google sign-in
    _app.tsx                # pathless protected layout (guard in beforeLoad)
    _app/
      dashboard.tsx
      system-logs.tsx
      catalog.tsx
      catalog/
        index.tsx           # placeholder
        units.tsx           # Danh mục đơn vị tính
        stock-in-reasons.tsx # Danh mục lý do nhập kho
        allocation-reasons.tsx # Danh mục lý do cấp phát
        recall-reasons.tsx  # Danh mục lý do thu hồi
        locations.tsx       # Danh mục vị trí
        program-codes.tsx   # Danh mục Program Code
        suppliers.tsx       # Danh mục nhà cung cấp
        acc-units.tsx       # Danh mục ACC Unit
      administration.tsx    # group layout (Outlet + title, for the breadcrumb)
      administration/
        index.tsx           # placeholder
        users.tsx           # layout (Outlet + title, for the breadcrumb)
        users/
          index.tsx         # /administration/users (user list)
          $userCode.tsx     # /administration/users/:userCode (user detail)
        permissions-group/  # route.tsx (guard view), index (list), new, $groupCode (detail), $groupCode_.edit
      assets.tsx
      assets_/              # trailing "_": not nested in assets.tsx (URL still /assets/...), so the breadcrumb is "Kho & Tồn kho › …"
        stock/              # route.tsx (title), index (warehouse list), $warehouseCode (stock detail), recalled/$assetClass (recalled assets not in a warehouse)
      purchase-requests.tsx
      allocations.tsx
      stocktake.tsx
  routeTree.gen.ts          # generated by the router plugin, never edit by hand
  main.tsx                  # i18n init + providers: QueryClient, AntdProvider, Router
  index.css                 # CSS layer order (antd between Tailwind base and utilities) + Inter font
```

- Use the `@/` path alias for `src/`.
- File names in kebab-case, React components in PascalCase.
- Feature code goes in `src/features/<feature>/` with `components/`, `api/`, `hooks/`, `schemas/` subfolders as needed. Route files only declare the route and render a feature component.
- Route naming: `$param` for dynamic segments (use descriptive names such as `$assetId`), `index.tsx` for the folder's own path, `route.tsx` for a folder layout, `-prefix` for files the router must ignore.
- Every page route under `_app/` sets `staticData: { titleKey }` (a translation key) so the header shows its title.

## 4. Navigation

The sidebar is data-driven from `src/config/navigation.ts`. Each item has a `labelKey` (`navigation:items.*`); the Vietnamese labels and the order must match exactly:

| #   | Label              | Path                | Group |
| --- | ------------------ | ------------------- | ----- |
| 1   | Dashboard          | `/dashboard`        |       |
| 2   | Quản trị hệ thống  | `/administration`   | yes   |
| 3   | Quản lý danh mục   | `/catalog`          | yes   |
| 4   | Quản lý tài sản    | `/assets`           | yes   |
| 5   | Tài sản của tôi    | `/assets/my-assets` |       |
| 6   | Cấp phát - Thu hồi | `/allocations`      | yes   |
| 7   | Kiểm kê            | `/stocktake`        | yes   |

- Submenus, in this order: Quản trị hệ thống › Quản lý người dùng (`/administration/users`), Nhật ký hệ thống (`/administration/system-logs`), Phân quyền (`/administration/permissions-group`); Quản lý danh mục › vị trí/khu vực, nhóm tài sản lớn - nhỏ, loại tài sản, tên tài sản, đơn vị tính, nhà cung cấp (`/catalog/suppliers`), lý do nhập kho, lý do cấp phát, lý do thu hồi, Program code, ACC Unit (`/catalog/acc-units`); Quản lý tài sản › Danh sách tài sản, Kho và tồn kho; Cấp phát - Thu hồi › Cấp phát (`/allocations/allocate`), Thu hồi (`/allocations/recall`); Kiểm kê › Đợt kiểm kê (`/stocktake/sessions`, built), Thực hiện kiểm kê (`/stocktake/perform`). Pages not built yet render `PagePlaceholder` ("Đang phát triển"). "Yêu cầu mua sắm" (`/purchase-requests`) is no longer in the sidebar; its route still exists.
- A plain item may carry a `permission` too ("Tài sản của tôi"). Groups open and items highlight from their leaf paths only, so "Tài sản của tôi" does not open "Quản lý tài sản".
- Each item has a lucide icon, using one consistent style.
- "Group" items have an optional `children` array in the config type. Submenu names come from the SRS only: **do not invent them**. The "Lịch sử luân chuyển" page (`/assets/movements`) is no longer in the sidebar (asked by the user); its route still exists.
  - While `children` is empty, a group renders as a normal link with a chevron indicator so that it is visually distinguishable.
  - Once `children` is provided, it renders as an antd `Menu` submenu with no other code changes.
- `path` is typed against the generated route tree, so a path must exist as a route.
- A child item may carry a `permission` (the page's `view` code): the sidebar hides it without that permission, and hides a group left with no child. The page's route guards the same code in `beforeLoad` (`requirePermission`), so a typed URL shows the 403 page (`components/forbidden.tsx`, via router `defaultErrorComponent` = `components/route-error.tsx`, which also renders a backend 403). Catalog pages: list routes (or the `asset-groups` layout route) need `view`; users: the `administration/users` layout route needs `identity.user.view`; permission groups: the `administration/permissions-group` layout route needs `identity.user-group.view`, its new/edit pages and the asset group new/edit pages also need `create`/`update`, otherwise the 403 page.
- Active state comes from the current route (fuzzy match on the leaf paths, so child routes keep their item and group active).
- Desktop: the sidebar can collapse to icons. Mobile (< 768px, `lib/use-is-mobile.ts`): no sidebar at all, see the mobile mode in §1.
- Sidebar header: full logo when expanded, a square "NTQ" badge when collapsed (the logo is too wide for the icon rail). Sidebar footer: account area (`UserMenu`).

## 5. Code conventions

- Strict TypeScript, no `any`.
- Font: Inter via `@fontsource-variable/inter` (full Vietnamese support).
- Keep components small and focused. API calls live in `features/*/api/` and are consumed through TanStack Query hooks, never called directly from presentation components.
- Use antd components for UI and Tailwind for layout (flex, grid, spacing, sizing). Prefer antd props (`type`, `size`, `block`, `danger`…) over restyling antd components with classes. No inline styles unless the value is dynamic (antd tokens from `theme.useToken()` count as dynamic).
- antd styles live in the `antd` CSS layer (`StyleProvider layer` + layer order in `index.css`), so Tailwind utilities override antd and the Tailwind reset does not. Note that the reset makes `svg` `display: block`.
- Brand color: logo blue `#0114a9`, defined once as `colorPrimary` in `src/lib/theme.ts`. Use antd tokens (`token.colorPrimary`, `Typography.Text type="secondary"`…), never hard-coded hex values or Tailwind palette colors.
- antd `locale` follows the i18n language (`vi_VN` / `en_US`) in `antd-provider.tsx`.
- Accessible: visible focus states, labels on icon-only buttons, semantic landmarks (`nav`, `header`, `main`).
- Do not add asset-management business logic, domain models, or mock data until requested.
- **Do not add UI text that the SRS or the user did not ask for**: no helper notes under fields (e.g. "Tối đa 255 ký tự"), no page subtitles/descriptions, no extra tooltips or explanations. Only labels, placeholders and messages defined in the SRS (or its common rules). Limits are enforced with `maxLength`/rules, not announced with a note.
- Do not invent backend contracts (endpoints, payloads, token formats). Leave a `// TODO(...)` where a contract is still unknown.
- SRS message codes (e.g. TST003, ALRT005) are translation keys under `messages` in the feature's locale files. Their official wording comes from the common message list; mark placeholder wording with a TODO.

### List screen layout (every list page follows it)

- **Header row**: `<h2>` title on the left; page-level actions on the right, **primary action last/rightmost** (Thêm mới, Tạo đề xuất). Secondary actions (Import, Export) before it; a rarely used one (Tải file mẫu) goes in the menu of its main button (`Space.Compact` + `Dropdown`). No more than 3 buttons in the header.
- **One `Card size="small"`** holds tabs (when the page has them, as the first thing in the card), then the filter bar, then the selection bar, then the table. Tabs never sit outside the card; no separate card per tab.
- **Filters = `FilterBar`** (`components/filter-bar.tsx`), never a hand-made `Form` grid. Label inside the Select (`filterSelectProps`), no label row, no separate reset button. Row: search + at most 2-3 main filters (those used most) + "Bộ lọc" button; everything else goes in the `advanced` panel. Up to 4 filters, no panel: all on the row (`primary`). Applied panel filters show as closable tags (`advancedChips`) while the panel is closed; "Đặt lại bộ lọc" shows only when something is applied (a default such as status = Active does not count). Filters stay in the URL (`<entity>-list-search.ts`).
- **Actions on checked rows** (In tem QR, Chuyển kho, Báo mất…) live in a selection bar above the table (`Đã chọn N …` + buttons + `Bỏ chọn`, `colorPrimaryBg`), shown only while rows are checked. No always-visible disabled buttons.
- **Paging keeps the scroll**: the user stays on the data, the page does not jump to the top. `useListSearch.changePage` already navigates with `resetScroll: false` + `state.keepScroll`; a page with its own paging `navigate` must do the same.
- **Wide tables**: columns the user must always see (status) and the actions column are `fixed: 'right'`; the code/name column is fixed left when the table scrolls sideways. Check at 1440 and 1024.
- Screen titles, breadcrumb and menu label should say the same thing (do not rename a menu item, fix the title instead; menu names come from the SRS).
- Check a new or changed list at 1440, 1024 and < 768px before calling it done.

## 6. Internationalization (i18n)

- Languages: English `en` (default, fallback) and Vietnamese `vi`. The choice sets `<html lang>` and is saved under `ntq-am.language` in `sessionStorage` (the tab's own, kept on reload) and `localStorage` (shared: open tabs follow a switch through the `storage` event, a new tab takes it while another tab is open). The open tabs are listed in `localStorage` (`ntq-am.language.openTabs`, removed on `pagehide`); once the last tab closes, the app opens in English again. A crashed browser can leave a stale tab in the list (no heartbeat, on purpose).
- **Never hard-code UI text.** Every visible string, `aria-label`, tooltip and toast goes through `t()`. Data from the API (names, emails…) is not translated.
- **One namespace per feature**, named after the feature folder: `src/features/<feature>/` ↔ `src/i18n/locales/<feature>/vi.json` + `en.json`. Shared texts go in `common`, sidebar labels in `navigation`.
- Adding a feature namespace:
  1. Create `src/i18n/locales/<feature>/vi.json` and `en.json` with the same keys.
  2. Register both in `src/i18n/resources.ts` (`vi`, `en`, with `satisfies typeof <feature>Vi` on the English file) and add the name to `NAMESPACES`.
- Keys are typed: a missing or misspelled key, or an English file missing a key, fails `npm run build`.
- Usage: inside a feature, `useTranslation('<feature>')` and `t('section.key')`; another namespace with a prefix, e.g. `useTranslation(['auth', 'common'])` then `t('common:actions.cancel')`. Components that render an arbitrary `TranslationKey` (`navigation:items.assets`…) use `useTranslation(NAMESPACES)`.
- Key style: camelCase nested by screen/section (`login.title`, `userMenu.logout`); SRS message codes keep their code as key (`messages.TST003`).

## 7. API and auth

- `lib/env.ts` reads `VITE_API_BASE_URL` and throws a clear error if it is missing. `.env.example` holds placeholder values only; never commit secrets. `.env*.local` is git-ignored.
- `lib/api-client.ts` creates the Axios instance with `baseURL` from env. `setupAuthInterceptors()` (called in `main.tsx`) adds the `Authorization: Bearer` and `X-Lang` headers and, on a 401, refreshes the tokens once and replays the request.
- `QueryClient` is passed into the router context in `__root.tsx` (`createRootRouteWithContext`) for use in loaders and guards.
- Login is **Google SSO only** (redirect flow). There is no registration screen and no email/password login: new staff accounts are created by the backend on first sign-in.
- Endpoints (`features/auth/api/auth-endpoints.ts`): `GET /v1/identity/auth/google-login` (full page navigation), `POST /refresh`, `GET /me`, `POST /logout`. The backend handles the Google callback itself (`/google-login/complete`).
- Redirect results (backend `Google:FrontendCallbackUrl` / `Google:FrontendLoginUrl`), always in the URL fragment:
  - Success: `/auth/callback#accessToken=…&accessTokenExpiresAt=…&refreshToken=…&refreshTokenExpiresAt=…`. The route stores the tokens, loads `me` and redirects to `/dashboard` (`replace`, so the tokens leave the history).
  - Error: `/login#error=account_inactive` (TST003) or `#error=login_failed`. The login route moves it to `?error=` for `useLoginErrorToast`.
  - Cancelled on the Google screen: plain `/login`, no message.
- Session: each field of the token pair is stored in its own cookie set by the frontend (`ntq-am.accessToken`, `ntq-am.accessTokenExpiresAt`, `ntq-am.refreshToken`, `ntq-am.refreshTokenExpiresAt`; `Path=/`, `SameSite=Strict`, `Secure` on HTTPS, each expiring with its token), shared by every tab. If the browser rejects the access token cookie (over 4 KB, the JWT carries every permission claim) it is kept in memory instead. The request interceptor refreshes when the access token is missing or about to expire. Refresh tokens are single use (reuse revokes the session), so refreshes are merged in a tab and serialized across tabs with the Web Locks API; tabs are notified of sign-in/out through `BroadcastChannel`. Never store tokens in `localStorage`.
- Guards: `_app.tsx` `beforeLoad` requires tokens and `ensureQueryData(currentUserQueryOptions)`; `login.tsx` redirects to `/dashboard` when tokens exist. When a refresh is rejected the tokens are cleared and `AppLayout` redirects to `/login` (also on logout in another tab).
- Frontend guards are not a substitute for backend authorization.

## 8. Enums (statuses, types, levels, any fixed list of values)

- **API first, always.** Before adding or using any fixed list of values (status, type, level, priority, action…), check whether the backend already serves it from `GET /v1/lookups/enums`:
  1. Look in `ApiEnums` (`features/lookups/types.ts`).
  2. If it is not there, check the backend: the `IEnumDefinitionProvider` classes (`backend/Modules/*/*.Application/*Enums.cs`, e.g. `CatalogEnums.cs`) and the enum declarations they reference. If the backend serves it but `ApiEnums` does not have it yet, add it to `ApiEnums` (camelCase name of the C# type, values in declaration order, exact casing) instead of creating a local enum.
  3. Only when the backend does not serve it, add a **local enum** in `src/i18n/locales/enums/vi.json` and `en.json`: top-level key = enum name (camelCase), child keys = values in display order (PascalCase like the backend), text = label. No code change is needed.
- Never duplicate a backend enum locally, and never hard-code option lists, value-to-label maps or enum labels in components or other locale files. When a local enum later appears in the API, delete it from `enums/*.json` and add it to `ApiEnums`; call sites do not change.
- Usage, identical for API and local enums: `<EnumSelect enumName="userStatus" />`, `<EnumLabel enumName="assetClass" value={…} />`, or `useEnum(name)` → `{ items, getLabel, isLoading }`. Names and values are typed; a typo fails the build, and so does a local enum named like a backend one.
- API enum labels are translated by the backend: the request sends `X-Lang` from the cache key's language, the cache is per language, and every language switch refetches. `_app.tsx` prefetches the enums without blocking navigation.
- If an enum the screen needs exists in neither the backend nor the SRS, ask instead of inventing its values.

## 9. Quality checks

```bash
npm run dev           # start dev server
npm run lint          # oxlint --deny-warnings (warnings fail too)
npm run typecheck     # tsc -b
npm run build         # tsc -b && vite build
npm run format        # Prettier (write)
npm run format:check  # Prettier (check only)
```

- **Pre-commit hook (husky + lint-staged)**, in `.husky/pre-commit`: staged `*.ts/tsx` go through `oxlint --deny-warnings` and Prettier, staged `json/css/md/html` through Prettier, then `npm run typecheck` runs on the whole project. A failure blocks the commit. Never bypass it with `--no-verify`; fix the error instead. `npm install` installs the hook (`prepare` script).
- Line endings are LF everywhere (`.gitattributes`), matching Prettier.
- Run `lint` and `build` before finishing a task. Do not claim checks passed unless they actually ran and succeeded.
- `docs/` and `src/routeTree.gen.ts` are excluded from Prettier. Never reformat the SRS files.
- At the end of each task, report assumptions, placeholders, and any open questions.

## Concurrency conflicts (TST002)

The backend answers 412 `TST002` when 2+ users change the same object (edit, delete, activate/deactivate, ...). `lib/concurrency-conflict.ts` (axios interceptor registered in `main.tsx`) shows the toast `common:messages.TST002` for 4s, then reloads the page. Pages only skip their own generic error toast on 412 (`hasStatus(error, 412)`); never add another TST002 toast. Always send the loaded `version` / `expectedVersion` so the backend can detect the conflict.
