import { HeartPulseIcon, LockClosedIcon } from './Icons'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <div className="footer-brand-row">
            <span className="brand-mark brand-mark--sm" aria-hidden="true">
              <HeartPulseIcon size={18} />
            </span>
            <span className="footer-title">Sức khỏe Thận</span>
          </div>
          <p className="footer-desc">
            Trợ lý đánh giá nguy cơ và hỗ trợ đọc hiểu chỉ số sức khỏe thận bằng tiếng Việt
            gần gũi cho người bệnh và người lớn tuổi.
          </p>
        </div>

        <div className="footer-meta">
          <p className="footer-privacy">
            <LockClosedIcon size={18} />
            <span>
              Thông tin của bạn không tự động lưu lại; chỉ lưu trên thiết bị này khi bạn
              chủ động chọn lưu để theo dõi về sau.
            </span>
          </p>
          <p className="footer-disclaimer">
            Kết quả chỉ mang tính chất tham khảo, không thay thế chẩn đoán hay chỉ định
            điều trị của bác sĩ.
          </p>
        </div>
      </div>
    </footer>
  )
}
