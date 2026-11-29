"""Rule-based Quick Screening checklist (Option 1A: no ML inference, educational triage only)."""
from __future__ import annotations


def evaluate_quick_screening(data: dict) -> dict:
    """
    Evaluate self-reported clinical history and basic symptoms without lab results.
    Clearly labeled as a rule-based preliminary screening checklist, NOT ML prediction.
    """
    score_points = 0
    highlighted_factors: list[str] = []

    if data.get("htn"):
        score_points += 2
        highlighted_factors.append("Có tiền sử tăng huyết áp (+2 điểm yếu tố nguy cơ)")
    if data.get("dm"):
        score_points += 2
        highlighted_factors.append("Có tiền sử đái tháo đường (+2 điểm yếu tố nguy cơ)")
    if data.get("edema"):
        score_points += 2
        highlighted_factors.append("Có triệu chứng phù chân hoặc mắt cá chân (+2 điểm dấu hiệu)")
    if data.get("bp_high"):
        score_points += 1
        highlighted_factors.append("Ghi nhận huyết áp cao gần đây (+1 điểm yếu tố nguy cơ)")
    if data.get("fatigue"):
        score_points += 1
        highlighted_factors.append("Mệt mỏi kéo dài không rõ nguyên nhân (+1 điểm dấu hiệu)")
    if data.get("poor_appetite"):
        score_points += 1
        highlighted_factors.append("Chán ăn hoặc buồn nôn (+1 điểm dấu hiệu)")
    if int(data.get("age", 0)) >= 60:
        score_points += 1
        highlighted_factors.append("Độ tuổi từ 60 trở lên (+1 điểm yếu tố nguy cơ)")

    max_points = 10

    if score_points >= 6:
        level = "elevated"
        display_title = "Nên chủ động đi khám và làm xét nghiệm thận sớm"
        display_message = (
            f"Bảng sàng lọc ghi nhận {score_points}/{max_points} điểm từ nhiều yếu tố nguy cơ và triệu chứng. "
            "Chế độ Sàng lọc nhanh không sử dụng mô hình AI và chưa có chỉ số máu/nước tiểu, vì vậy bạn nên "
            "đến cơ sở y tế để bác sĩ kiểm tra trực tiếp."
        )
        recommendations = [
            "Đặt lịch khám chuyên khoa Nội hoặc Thận – Tiết niệu trong thời gian sớm để được bác sĩ đánh giá.",
            "Hỏi bác sĩ về các xét nghiệm cơ bản như Creatinine máu, Albumin/tổng phân tích nước tiểu và đường huyết.",
            "Theo dõi huyết áp đều đặn và không tự ý dùng thuốc giảm đau, thực phẩm chức năng hay thuốc nam khi chưa có chỉ định.",
        ]
    elif score_points >= 3:
        level = "moderate"
        display_title = "Có một số yếu tố cần theo dõi và kiểm tra thêm"
        display_message = (
            f"Bảng sàng lọc ghi nhận {score_points}/{max_points} điểm từ tiền sử hoặc dấu hiệu ban đầu. "
            "Để có cơ sở rõ ràng hơn, bạn nên kiểm tra huyết áp định kỳ và trao đổi với nhân viên y tế về việc xét nghiệm máu, nước tiểu."
        )
        recommendations = [
            "Nếu đã có phiếu xét nghiệm gần đây, hãy chuyển sang chế độ Đánh giá chuyên sâu (8 chỉ số) để đối chiếu với mô hình nghiên cứu.",
            "Duy trì kiểm soát tốt huyết áp và đường huyết (nếu có tiền sử bệnh nền) theo hướng dẫn của bác sĩ.",
            "Giữ chế độ ăn nhạt hợp lý, uống đủ nước theo thể trạng và khám định kỳ.",
        ]
    else:
        level = "low"
        display_title = "Chưa ghi nhận nhiều dấu hiệu cảnh báo qua bảng hỏi nhanh"
        display_message = (
            f"Bảng sàng lọc ghi nhận {score_points}/{max_points} điểm. Tuy nhiên, bệnh thận mạn tính giai đoạn sớm "
            "thường ít biểu hiện triệu chứng rõ ràng bên ngoài, nên bảng hỏi nhanh không thể loại trừ hoàn toàn nguy cơ."
        )
        recommendations = [
            "Duy trì khám sức khỏe định kỳ hằng năm với xét nghiệm nước tiểu và chức năng thận cơ bản.",
            "Hạn chế ăn quá mặn, duy trì vận động vừa sức và không tự ý lạm dụng thuốc kháng viêm giảm đau.",
            "Nếu có phiếu xét nghiệm máu và nước tiểu, bạn có thể dùng chế độ Đánh giá chuyên sâu (8 chỉ số) để tham khảo thêm.",
        ]

    if not highlighted_factors:
        highlighted_factors.append("Không ghi nhận yếu tố nguy cơ hoặc triệu chứng nổi bật trong 7 mục sàng lọc nhanh.")

    return {
        "mode": "quick_screening_rule_based",
        "uses_ml_model": False,
        "screening_level": level,
        "score_points": score_points,
        "max_points": max_points,
        "display_title": display_title,
        "display_message": display_message,
        "highlighted_factors": highlighted_factors,
        "recommendations": recommendations,
        "disclaimer": (
            "Đây là bảng kiểm sàng lọc triệu chứng sơ bộ theo quy tắc tham khảo (KHÔNG sử dụng mô hình Machine Learning) "
            "và không thay thế chẩn đoán hay chỉ định xét nghiệm của bác sĩ."
        ),
    }
