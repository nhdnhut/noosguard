-- Custom emails staff write and send to one customer at a time: a template
-- (subject, heading, body, optional button) with {{name}}/{{company}}/{{email}}/
-- {{dashboard}} placeholders. Sends go to mail_log like every other email
-- (kind 'custom', no body stored) and to the audit log.
CREATE TABLE mail_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('vi','en')),
  tone TEXT NOT NULL DEFAULT 'info' CHECK (tone IN ('info','ok','warn','danger')),
  subject TEXT NOT NULL,
  heading TEXT NOT NULL,
  body TEXT NOT NULL,
  cta_label TEXT,
  cta_url TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE mail_log ADD COLUMN template_id UUID REFERENCES mail_templates(id) ON DELETE SET NULL;

-- Starter templates, ready to edit.
INSERT INTO mail_templates (name, locale, tone, subject, heading, body, cta_label, cta_url) VALUES
('Cảm ơn sau buổi demo', 'vi', 'info',
 'NoosGuard cho {{company}}: các bước tiếp theo',
 'Cảm ơn {{name}} đã dành thời gian cho NoosGuard',
 E'Chào {{name}},\n\nCảm ơn bạn đã xem NoosGuard chạy trên luồng thanh toán của {{company}}. Như đã trao đổi, bạn có thể bắt đầu ngay ở chế độ Test: không cần đổi cổng thanh toán, không cần đội rủi ro riêng.\n\nBa việc để bật bảo vệ:\n1. Đăng nhập dashboard và tạo khóa API.\n2. Cài SDK hoặc plugin WooCommerce, dán khóa.\n3. Chạy một kịch bản trong Sandbox Lab để thấy ALLOW, HOLD, DENY kèm lý do.\n\nNếu cần, trả lời thư này: chúng tôi hỗ trợ tích hợp trực tiếp.',
 'Mở dashboard', '{{dashboard}}'),
('Nhắc hoàn tất tích hợp', 'vi', 'warn',
 '{{company}} còn một bước để bật bảo vệ',
 'Tài khoản {{company}} chưa nhận đơn đầu tiên',
 E'Chào {{name}},\n\nTài khoản NoosGuard của {{company}} đã sẵn sàng nhưng chưa có giao dịch nào đi qua. Thường chỉ còn thiếu bước dán khóa API vào cửa hàng hoặc thêm địa chỉ webhook.\n\nTrang Tích hợp trong dashboard có hướng dẫn từng bước và nút gửi webhook thử.',
 'Hoàn tất tích hợp', '{{dashboard}}/integrate'),
('Thông báo bảo trì', 'vi', 'warn',
 'Lịch bảo trì NoosGuard',
 'Bảo trì theo lịch',
 E'Chào {{name}},\n\nNoosGuard sẽ bảo trì trong khung giờ đã thông báo. Trong thời gian này, cửa hàng của {{company}} vẫn nhận thanh toán theo chế độ dự phòng bạn đã chọn (cho qua hoặc giữ lại).\n\nKhông cần thao tác gì thêm. Mọi giao dịch trong khung giờ này vẫn được ghi lại để xem sau.',
 NULL, NULL),
('Follow-up after a demo', 'en', 'info',
 'NoosGuard for {{company}}: next steps',
 'Thanks for your time, {{name}}',
 E'Hi {{name}},\n\nThanks for watching NoosGuard run on {{company}}''s checkout. You can start in Test mode today: no gateway change and no in-house risk team needed.\n\nThree steps to turn protection on:\n1. Sign in to the dashboard and create an API key.\n2. Install the SDK or the WooCommerce plugin and paste the key.\n3. Run a Sandbox Lab scenario to see ALLOW, HOLD and DENY with their reasons.\n\nReply to this email and we will help with the integration directly.',
 'Open dashboard', '{{dashboard}}');
