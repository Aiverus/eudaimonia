import type { LocalizedQuestCopy } from "./types";

export const QUESTS_VI: Record<string, LocalizedQuestCopy> = {
  // =========================================================================
  // COMMUNICATION & OUTREACH (charisma) — 12 quests
  // =========================================================================
  lib_cha_01: {
    title: "Nhận ra một điểm mạnh cụ thể ở ai đó hôm nay",
    description:
      "Chú ý một việc mà ai đó quanh {setting} làm rất tốt hôm nay, rồi ghi lại điều gì khiến cách làm đó hiệu quả.",
    promptHint: "Ghi tên người bạn quan sát, điểm mạnh cụ thể bạn thấy và vì sao nó nổi bật.",
  },
  lib_cha_02: {
    title: "Gửi một lời khen chân thành, cụ thể",
    description:
      "Khen một người về một chi tiết cụ thể họ làm tốt, nói hay hoặc xử lý khéo hôm nay.",
    promptHint: "Chia sẻ bạn đã khen ai, chi tiết cụ thể nào và phản ứng của họ ra sao.",
  },
  lib_cha_03: {
    title: "Bắt chuyện ngắn một cách thân thiện",
    description:
      "Chào hỏi và trò chuyện ngắn khoảng 2 phút với một người mới hoặc người bạn ít nói chuyện ở {setting}.",
    promptHint: "Ghi lại bạn đã nói chuyện với ai, mở lời thế nào và một điều bạn biết thêm.",
  },
  lib_cha_04: {
    title: "Đặt 3 câu hỏi nối tiếp trong một cuộc trò chuyện",
    description:
      "Trong một cuộc trò chuyện thật hôm nay, hãy đặt 3 câu hỏi nối tiếp thật sự tò mò trước khi nói về bản thân.",
    promptHint: "Liệt kê 3 câu hỏi bạn đã hỏi và câu trả lời khiến bạn bất ngờ nhất.",
  },
  lib_cha_05: {
    title: "Tóm tắt lại ý của đối phương trước khi đáp lời",
    description:
      "Khi trao đổi về {project} hoặc chuyện thường ngày, hãy nhắc lại ý chính của đối phương bằng lời của bạn để chắc rằng mình hiểu đúng.",
    promptHint: "Viết lại điều bạn đã tóm tắt và xem họ có xác nhận bạn hiểu đúng ý không.",
  },
  lib_cha_06: {
    title: "Kết nối lại với 2 người bạn tôn trọng",
    description:
      "Gửi 2–3 tin nhắn ngắn gọn, chân thành cho bạn học, đồng nghiệp hoặc cố vấn liên quan đến {skill}.",
    promptHint: "Ghi lại bạn đã nhắn cho ai, vì sao chọn họ và bạn đã hỏi hoặc chia sẻ điều gì.",
  },
  lib_cha_07: {
    title: "Tập kể một câu chuyện 90 giây thành tiếng",
    description:
      "Lập dàn ý và nói thành tiếng (hoặc ghi âm) một câu chuyện rõ ràng dài 90 giây về một bài học thực tế từ {project}.",
    promptHint: "Tóm tắt mở đầu, bước ngoặt và bài học rút ra trong câu chuyện 90 giây của bạn.",
  },
  lib_cha_08: {
    title: "Xin lời khuyên thẳng thắn từ một người đáng tin",
    description:
      "Hỏi một người bạn tin tưởng về góc nhìn thẳng thắn của họ cho một quyết định cụ thể trong {project}.",
    promptHint: "Ghi lại bạn đã hỏi ai, câu hỏi cụ thể là gì và lời khuyên hữu ích nhất họ đưa ra.",
  },
  lib_cha_09: {
    title: "Nhớ và gọi đúng tên kèm một chi tiết về ai đó",
    description:
      "Chủ động nhớ và gọi tên một người cùng với một chi tiết cụ thể họ từng nhắc đến trước đó.",
    promptHint: "Ghi lại tên và chi tiết cụ thể bạn đã nhớ và dùng một cách tự nhiên.",
  },
  lib_cha_10: {
    title: "Ghi âm và cải thiện một đoạn giải thích 2 phút",
    description:
      "Tự ghi âm đoạn giải thích về {project} trong 2 phút, nghe lại để sửa từ thừa hoặc nói quá nhanh, rồi thu lại một bản gọn gàng hơn.",
    promptHint: "Ghi lại lỗi nói bạn phát hiện ở bản 1 và bản 2 đã cải thiện thế nào.",
  },
  lib_cha_11: {
    title: "Đưa ra một đề nghị rõ ràng, trực diện",
    description:
      "Đề nghị rõ ràng và lịch sự một việc giúp ích cho {skill} (xin góp ý, nhờ giới thiệu, nhờ hỗ trợ hoặc đặt ranh giới) mà không xin lỗi vòng vo.",
    promptHint: "Nêu rõ đề nghị bạn đưa ra, gửi tới ai và kết quả nhận được (đồng ý, từ chối hoặc bước tiếp theo).",
  },
  lib_cha_12: {
    title: "Nhìn lại một cuộc trò chuyện hơi gượng gạo",
    description:
      "Nhớ lại một khoảnh khắc giao tiếp căng thẳng hoặc ngập ngừng tuần này, ghi rõ vì sao thấy gượng và lần sau bạn sẽ nói gì.",
    promptHint: "Nêu khoảnh khắc bạn ngập ngừng, lý do thấy gượng và câu nói bạn sẽ dùng lần sau.",
  },

  // =========================================================================
  // BUILDING & EXECUTION (craft) — 10 quests
  // =========================================================================
  lib_crf_01: {
    title: "60p Tập trung xây dựng sản phẩm",
    description:
      "Dành 60 phút không gián đoạn để đẩy tiến độ một phần cụ thể của {project}, để điện thoại ngoài tầm tay.",
    promptHint: "Nêu chính xác phần bạn đã xây dựng hoặc hoàn thành trong phiên tập trung không gián đoạn.",
  },
  lib_crf_02: {
    title: "Hoàn thiện và chia sẻ một phần việc nhỏ",
    description:
      "Đưa một phần nhỏ của {project} từ bản nháp sang bản hoàn chỉnh hôm nay (một commit, bản thảo, thiết kế hoặc ghi chú).",
    promptHint: "Nêu tên phần việc nhỏ bạn đã xong và nơi lưu trữ (commit, bản thảo hoặc đường dẫn).",
  },
  lib_crf_03: {
    title: "Đưa sản phẩm cho một người thật xem và góp ý",
    description:
      "Chia sẻ một phần của {project} với người dùng thật, bạn học hoặc đồng nghiệp và ghi lại phản hồi trung thực của họ.",
    promptHint: "Ghi lại ai đã xem sản phẩm của bạn và góp ý thẳng thắn quan trọng nhất nhận được.",
  },
  lib_crf_04: {
    title: "40p Gỡ nút thắt lớn nhất trong quy trình làm việc",
    description:
      "Dành 40 phút xử lý dứt điểm lỗi khó chịu nhất, sự bừa bộn hoặc vấn đề cài đặt đang làm chậm {skill}.",
    promptHint: "Mô tả nút thắt bạn vừa xử lý và quy trình bây giờ mượt hơn ra sao.",
  },
  lib_crf_05: {
    title: "Cắt bớt việc ưu tiên thấp khỏi danh sách việc cần làm",
    description:
      "Rà soát danh sách việc của {project} và bỏ hoặc dời ít nhất 2 việc ít tác động để tập trung vào việc quan trọng nhất.",
    promptHint: "Liệt kê các việc bạn đã bỏ hoặc dời và đầu việc chính bạn bảo vệ được.",
  },
  lib_crf_06: {
    title: "Phân tích một hình mẫu xuất sắc trong lĩnh vực của bạn",
    description:
      "Dành 30 phút nghiên cứu kỹ một sản phẩm hoặc ví dụ chất lượng trong {skill} và ghi lại 3 ý tưởng cụ thể áp dụng được cho {project}.",
    promptHint: "Nêu tên hình mẫu bạn nghiên cứu và 2–3 ý tưởng cụ thể có thể học hỏi hoặc tránh.",
  },
  lib_crf_07: {
    title: "Viết một trang ghi chú cho một quyết định quan trọng",
    description:
      "Viết ngắn gọn về một quyết định còn mở trong {project}: liệt kê các phương án, đánh đổi và hướng bạn chọn.",
    promptHint: "Tóm tắt phương án bạn chọn, đánh đổi chính và cách bạn đo lường kết quả.",
  },
  lib_crf_08: {
    title: "Chia sẻ công khai một cập nhật tiến độ ngắn",
    description:
      "Đăng hoặc gửi một cập nhật ngắn gọn, bản demo hoặc bài tóm tắt cho thấy bạn đã làm hay học được gì ở {skill} tuần này.",
    promptHint: "Chia sẻ bạn đã đăng hoặc gửi nội dung gì, ở đâu và có phản hồi ban đầu nào không.",
  },
  lib_crf_09: {
    title: "Viết hướng dẫn rõ ràng cho dự án của bạn",
    description:
      "Dọn gọn hướng dẫn, README hoặc các bước vận hành của {project} để chính bạn sau này (hoặc người mới) bắt nhịp được trong 5 phút.",
    promptHint: "Nêu tên phần hoặc quy trình bạn đã tài liệu hóa và điểm mờ nào bạn đã làm rõ.",
  },
  lib_crf_10: {
    title: "Chỉ ra 3 rủi ro có thể làm chững dự án của bạn",
    description:
      "Liệt kê 3 lý do dễ khiến {project} bị chững lại nhất trong 90 ngày tới, và làm ngay một bước phòng ngừa rủi ro lớn nhất hôm nay.",
    promptHint: "Liệt kê 3 rủi ro bạn nhận diện và một hành động phòng ngừa bạn đã làm hôm nay.",
  },

  // =========================================================================
  // HEALTH & ENERGY (vitality) — 10 quests
  // =========================================================================
  lib_vit_01: {
    title: "35p Tập sức mạnh hoặc bodyweight",
    description:
      "Hoàn thành buổi tập sức mạnh hoặc bodyweight 35 phút cho {skill} với kỹ thuật ổn định và ghi lại các bài đã tập.",
    promptHint: "Ghi lại các bài tập, số hiệp/lần hoặc cường độ bạn đã hoàn thành.",
  },
  lib_vit_02: {
    title: "30p Đi bộ nhanh ngoài trời không cầm điện thoại",
    description:
      "Đi bộ nhanh hoặc chạy nhẹ ngoài trời 30 phút mà không mở điện thoại lướt xem.",
    promptHint: "Ghi lại cung đường, thời gian hoặc quãng đường và cảm giác của bạn sau đó.",
  },
  lib_vit_03: {
    title: "20p Giãn cơ & Chỉnh lại tư thế",
    description:
      "Dành 20 phút giãn vùng hông, vai và lưng trên đang căng cứng sau thời gian ngồi bàn làm việc.",
    promptHint: "Nêu các vùng cơ bạn đã giãn (hông, vai, lưng trên) và các động tác đã tập.",
  },
  lib_vit_04: {
    title: "Đón 15p nắng sáng & Uống đủ nước",
    description:
      "Ra ngoài đón 10–15 phút ánh sáng tự nhiên buổi sáng và uống một ly nước đầy trước khi mở mạng xã hội.",
    promptHint: "Ghi lại giờ bạn ra ngoài, lượng nước đã uống và mức độ tỉnh táo sau đó.",
  },
  lib_vit_05: {
    title: "25p Tập cardio ngắt quãng",
    description:
      "Hoàn thành 25 phút cardio ngắt quãng có nhịp nghỉ rõ ràng (chạy bộ, đạp xe, nhảy dây hoặc leo cầu thang).",
    promptHint: "Ghi lại cấu trúc bài tập (VD: 6 lượt chạy nhanh 30 giây) và mức độ nỗ lực.",
  },
  lib_vit_06: {
    title: "Tắt màn hình 30p trước giờ ngủ",
    description:
      "Cất các thiết bị màn hình sáng trước khi ngủ 30 phút và giảm ánh đèn để sáng mai dậy tỉnh táo cho {project}.",
    promptHint: "Ghi lại giờ tắt màn hình, thói quen thư giãn trước khi ngủ và giờ lên giường.",
  },
  lib_vit_07: {
    title: "Quan sát khung giờ năng lượng cao nhất hôm nay",
    description:
      "Để ý xem trong {setting} hôm nay lúc nào đầu óc bạn sắc bén nhất và lúc nào dễ đuối, từ đó chọn giờ tốt nhất cho việc khó.",
    promptHint: "Chỉ ra khung giờ tập trung tốt nhất, lúc tụt năng lượng buổi chiều và một điều chỉnh lịch.",
  },
  lib_vit_08: {
    title: "Đổi một bữa phụ chế biến sẵn sang thực phẩm tươi",
    description:
      "Chọn một bữa ăn hoặc bữa phụ cân bằng, giàu đạm từ thực phẩm tự nhiên thay cho đồ ăn vặt nhiều đường hay chế biến sẵn.",
    promptHint: "Nêu món bạn đã đổi và năng lượng buổi chiều của bạn thay đổi thế nào.",
  },
  lib_vit_09: {
    title: "15p Hít thở chậm & Hạ căng thẳng",
    description:
      "Dành 10–15 phút hít thở chậm bằng mũi hoặc thở vuông ở nơi yên tĩnh để giảm căng thẳng và làm dịu đầu óc.",
    promptHint: "Ghi lại cách thở bạn dùng và mức căng thẳng giảm ra sao (thang 1–10).",
  },
  lib_vit_10: {
    title: "30p Vận động nhẹ phục hồi cơ thể",
    description:
      "Dành 30 phút vận động nhẹ nhàng — đi dạo thư giãn, bơi nhẹ hoặc giãn cơ chậm — giúp cơ thể phục hồi.",
    promptHint: "Ghi lại hoạt động nhẹ bạn đã làm (và người đi cùng, nếu có) cùng cảm giác cơ thể.",
  },

  // =========================================================================
  // LEARNING & DEEP STUDY (intellect) — 10 quests
  // =========================================================================
  lib_int_01: {
    title: "45p Tự kiểm tra kiến thức không nhìn tài liệu",
    description:
      "Đóng hết tài liệu trong 45 phút, tự viết lại mọi thứ bạn nhớ về các chủ đề chính của {skill}, rồi đối chiếu xem hổng chỗ nào.",
    promptHint: "Liệt kê các chủ đề bạn tự kiểm tra không nhìn vở và lỗ hổng kiến thức vừa phát hiện.",
  },
  lib_int_02: {
    title: "30p Giải thích một khái niệm khó bằng lời dễ hiểu",
    description:
      "Chọn một ý khó trong {skill} và viết một trang giải thích bằng ngôn ngữ đời thường, như đang giảng cho người mới bắt đầu.",
    promptHint: "Nêu khái niệm bạn tự giải thích và thuật ngữ nào bạn đã đơn giản hóa được.",
  },
  lib_int_03: {
    title: "35p Đọc một tài liệu quan trọng & Ghi 3 ý rút ra",
    description:
      "Dành 35 phút đọc kỹ một chương sách, bài báo hoặc tài liệu cốt lõi cho {project} và ghi lại 3 ý rút ra rõ ràng.",
    promptHint: "Ghi tên tài liệu bạn đã đọc và 3 ý rút ra sắc nét nhất.",
  },
  lib_int_04: {
    title: "40p Giải bài tập thực hành có bấm giờ",
    description:
      "Làm các bài tập khó trong {skill} suốt 40 phút mà không xem gợi ý hay đáp án cho đến khi hết giờ.",
    promptHint: "Ghi lại số bài đã làm, kết quả đạt được và chỗ vướng khó nhất.",
  },
  lib_int_05: {
    title: "25p Xem lại lỗi sai gần đây & Cách phòng tránh",
    description:
      "Dành 25 phút rà lại 2–3 lỗi sai gần đây trong {skill} và ghi ra một bước kiểm tra ngắn để không lặp lại nữa.",
    promptHint: "Mô tả 2–3 lỗi bạn đã xem lại và cách kiểm tra giúp tránh lặp lại từng lỗi.",
  },
  lib_int_06: {
    title: "25p Vẽ sơ đồ tư duy 1 trang",
    description:
      "Dành 25 phút vẽ một sơ đồ trên 1 trang giấy thể hiện cách các ý chính của {skill} kết nối với {project}.",
    promptHint: "Mô tả các mối liên kết bạn đã vẽ và một ý tưởng chợt thông suốt.",
  },
  lib_int_07: {
    title: "25p Giảng lại một chủ đề hoặc hỏi cố vấn",
    description:
      "Dành 25 phút giảng thành tiếng một khái niệm khó cho bạn bè, hoặc mang 2 câu hỏi đã chuẩn bị kỹ đi hỏi giảng viên/cố vấn.",
    promptHint: "Ghi lại bạn đã giảng cho ai hoặc hỏi ai, và câu hỏi nào giúp bạn hiểu sâu hơn.",
  },
  lib_int_08: {
    title: "20p Ôn thẻ ghi nhớ hoặc ghi chú học tập",
    description:
      "Dành 20 phút ôn hết bộ flashcard đến hạn hoặc viết 8 thẻ hỏi-đáp rõ ràng từ buổi học {skill} hôm nay.",
    promptHint: "Ghi lại số thẻ bạn đã ôn hoặc tạo mới và thẻ khó nhất bạn vừa nhớ được.",
  },
  lib_int_09: {
    title: "25p Tự phản biện điểm yếu trong kế hoạch của mình",
    description:
      "Dành 25 phút viết ra những lập luận phản bác sắc bén nhất nhắm vào cách làm hiện tại cho {project} để sớm thấy điểm mù.",
    promptHint: "Tóm tắt phản biện mạnh nhất bạn tự viết ra và nó có làm thay đổi kế hoạch không.",
  },
  lib_int_10: {
    title: "30p Tóm gọn điều vừa học thành 5 gạch đầu dòng",
    description:
      "Dành 30 phút chắt lọc phần kiến thức {skill} mới học thành 5 gạch đầu dòng rõ ràng, áp dụng ngay được vào {project}.",
    promptHint: "Liệt kê 5 ý chính bạn đúc kết được và bước hành động tiếp theo chúng mở ra.",
  },

  // =========================================================================
  // FOCUS & CONSISTENCY (willpower) — 10 quests
  // =========================================================================
  lib_wil_01: {
    title: "45p Tập trung sâu, để điện thoại ở phòng khác",
    description:
      "Để điện thoại ở ngoài phòng và tập trung làm {project} trong 45 phút không bị ngắt quãng.",
    promptHint: "Ghi lại bạn đã để điện thoại ở đâu và hoàn thành được gì trong phiên đó.",
  },
  lib_wil_02: {
    title: "30p Nếp buổi sáng trước khi mở mạng xã hội",
    description:
      "Dành 30 phút đầu tiên sau khi thức dậy để vệ sinh cá nhân, vận động hoặc lên kế hoạch — không mở mạng xã hội, tin tức hay tin nhắn.",
    promptHint: "Chia sẻ bạn đã làm gì thay cho việc lướt điện thoại trong 30 phút đầu ngày.",
  },
  lib_wil_03: {
    title: "Loại bỏ 2 tác nhân gây phân tâm khỏi góc làm việc",
    description:
      "Chỉ ra 2 thứ trong {setting} hay kéo bạn mất tập trung và làm chúng khó với tới hơn (đăng xuất, chặn trang web hoặc dọn bàn).",
    promptHint: "Nêu tên 2 tác nhân phân tâm bạn phát hiện và cách bạn đã chặn hoặc dọn chúng.",
  },
  lib_wil_04: {
    title: "35p Bắt đầu ngay với việc bạn đang né tránh",
    description:
      "Dành 35 phút xử lý đúng đầu việc khó của {project} mà bạn cứ chần chừ, trước khi mở email hay làm mấy việc lặt vặt.",
    promptHint: "Nêu tên việc bạn bắt tay làm và cảm giác ngại khó kéo dài bao lâu sau khi bắt đầu.",
  },
  lib_wil_05: {
    title: "Dừng 3 phút trước khi chiều theo cơn phân tâm",
    description:
      "Khi thấy muốn cầm điện thoại hoặc nhảy việc hôm nay, hãy chờ 3 phút, ghi lại điều gì kích hoạt nó rồi quay lại với {skill}.",
    promptHint: "Mô tả cơn muốn phân tâm bạn nhận ra, tác nhân kích hoạt và cách bạn quay lại làm việc.",
  },
  lib_wil_06: {
    title: "Viết 3 quy tắc 'Nếu phân tâm, thì tôi sẽ...'",
    description:
      "Viết 3 quy tắc đơn giản dạng 'Nếu [gặp phân tâm], thì tôi sẽ [hành động cụ thể]' cho {setting} và đặt ngay trước mắt lúc làm việc.",
    promptHint: "Ghi lại ít nhất 2 quy tắc 'Nếu phân tâm, thì tôi sẽ...' bạn vừa viết.",
  },
  lib_wil_07: {
    title: "Gửi tin nhắn chốt mục tiêu ngắn cho một người bạn",
    description:
      "Nhắn nhanh cho một người bạn hoặc bạn học cùng về đúng một đầu việc của {project} bạn cam kết hoàn thành hôm nay.",
    promptHint: "Ghi lại bạn đã nhắn cho ai và đầu việc cụ thể bạn cam kết hoàn thành.",
  },
  lib_wil_08: {
    title: "Tắt màn hình đúng giờ quy định buổi tối",
    description:
      "Đóng các tab công việc và màn hình giải trí vào một giờ cố định tối nay (sớm hơn ít nhất 30 phút) để buổi {skill} ngày mai khởi đầu tỉnh táo.",
    promptHint: "Ghi lại mốc giờ bạn tắt màn hình và điều gì giúp bạn giữ đúng giờ tối nay.",
  },
  lib_wil_09: {
    title: "Rà soát thói quen trong tuần & Thêm một hàng rào bảo vệ",
    description:
      "Dành 20 phút kiểm tra thói quen nào tuần này giữ tốt, chỗ nào bị trượt nhịp và chọn một điều chỉnh thực tế cho ngày mai.",
    promptHint: "Chia sẻ thói quen nào giữ vững, chỗ nào bạn trượt nhịp và điều chỉnh bạn chọn.",
  },
  lib_wil_10: {
    title: "60p Đơn nhiệm tuyệt đối, không phân tâm",
    description:
      "Tắt toàn bộ thông báo, chỉ mở đúng một cửa sổ làm việc và tập trung vào {project} trong 60 phút không gián đoạn.",
    promptHint: "Ghi lại thời gian bạn tập trung, phần việc đã xong và bạn có giữ được không chuyển tab không.",
  },
};
