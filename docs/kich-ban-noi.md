# Bản nói đầy đủ cho 32 slide bảo vệ

Dùng kèm `slides/Slide-bao-ve.pptx`. Lời nói dưới đây viết để **nói thành tiếng**: câu ngắn, mỗi thuật ngữ được giải thích ngay lần đầu xuất hiện, và số liệu khớp với báo cáo. Phần Notes trong file slide là bản rút gọn của tài liệu này. Bảng thời lượng và 16 câu phản biện nằm ở `docs/defense-QA.md`.

## Cách dùng

Có ba mức. Thời lượng ước theo tốc độ 160 âm tiết/phút, giống `defense-QA.md`.

| Mức | Nói gì | Thời lượng | Dùng khi |
|---|---|---|---|
| **Bản 7 phút** (đúng đề, 5–7 phút) | Ở 12 slide ⭐ (5, 6, 9, 10, 11, 12, 13, 23, 25, 27, 28, 29): nói đoạn "Bản 7 phút". Ở các slide còn lại: chỉ nói "Câu chốt". Bấm qua slide 17 và 19 | khoảng 7 phút | **Buổi bảo vệ** |
| Bản 12 phút | Phần Notes trong file slide | khoảng 12 phút | Thầy cho thêm thời gian |
| Bản đầy đủ | Toàn bộ phần "Lời nói" trong tài liệu này | khoảng 28 phút (nói nhanh thì khoảng 22 phút) | **Để hiểu và tập**; dùng để trả lời khi thầy hỏi sâu vào một slide |

Cách tập: đọc bản đầy đủ cho hiểu, rồi tập nói bản 7 phút. Khi thầy hỏi vào slide nào, lấy ý trong "Lời nói" của slide đó ra trả lời.
- **Chia người nói.** Long nói slide 1–7, 15–21 và 29–32. Thành nói slide 8–14 và 22–28. Người chuyển lượt nói câu mời ở slide 7, 14, 21, 28.

**Năm mẹo nói**

1. **Nói số tròn.** Nói "khoảng một nghìn rưỡi", không đọc "một nghìn năm trăm lẻ không". Số chính xác đã có trên slide.
2. **Gọi theo nghĩa, không đọc mã.** Nói "yêu cầu không nhận quá sức", không nói "R một". Chỉ đọc mã khi thầy hỏi.
3. **Chỉ tay trước khi nói.** Mỗi slide có mục "Chỉ vào". Chỉ tay vào chỗ đó rồi mới nói, để người nghe biết nhìn đâu.
4. **Nghỉ một nhịp sau câu chốt.** Câu chốt là câu thầy cần nhớ, đừng nói liền sang slide sau.
5. **Không đọc slide.** Slide có chữ. Lời nói giải thích *vì sao* chứ không lặp lại chữ trên slide.

---

## Phần mở đầu

### Slide 1 · Bìa

**Long · khoảng 20 giây** · Chỉ vào: dòng in nghiêng giữa slide.

> Em chào thầy và các bạn. Nhóm 19 gồm em là Bảo Long và bạn Nguyên Thành. Đề tài của nhóm là chủ đề sáu, giao hàng chặng cuối, tức đoạn đường từ kho tới tay người nhận. Nhóm làm cùng lúc hai biến thể A và B. Cả bài chỉ chứng minh một câu, là dòng in nghiêng này: giao thất bại ăn mất chỗ của ca, nên hai bài toán phải giải chung.

**Câu chốt:** Giao thất bại ăn mất chỗ của ca, nên hai bài toán phải giải chung.

### Slide 2 · Nội dung trình bày

**Long · khoảng 20 giây** · Chỉ vào: sáu ô, rồi dòng chữ nhỏ cuối mỗi ô.

> Bài gồm sáu phần, xếp theo đúng barem của đề. Dòng chữ nhỏ cuối mỗi ô là mục điểm tương ứng. Em trình bày phần một, ba và sáu: đặt vấn đề, kiến trúc, lộ trình. Bạn Thành trình bày phần hai, bốn và năm: thuật toán, lý do chọn phương án, và kiểm chứng. Cuối mỗi slide có một dòng ghi nguồn số liệu trong báo cáo, để thầy tra khi cần.

**Câu chốt:** Sáu phần, mỗi phần ứng với một mục barem.

---

## Phần 1 · Đặt vấn đề (Long)

### Slide 3 · Hôm nay L&T Express giao hàng bằng Excel và Zalo

**Long · khoảng 40 giây** · Chỉ vào: hàng trên (bốn bước), rồi ba ô đỏ ở hàng dưới.

> Nhóm chọn một công ty giả định tên L&T Express: một kho ở Đống Đa, giao cho ba quận Đống Đa, Hai Bà Trưng và Thanh Xuân, ngày thường khoảng sáu nghìn đơn và một trăm mười shipper. Đề cho phép tự đặt giả định, nên mọi con số trong bài đều có mã giả định và lý do ghi trong báo cáo.
>
> Hàng trên là cách công ty làm hôm nay. Shop gửi đơn, điều phối chia đơn bằng Excel, shipper đi giao rồi báo kết quả qua nhóm Zalo.
>
> Cách làm đó sinh ra ba chỗ đau ở hàng dưới:
> - Không biết ca nào đã đầy, nên ca quá tải mà không ai thấy trước.
> - Giao lại "đến khi được", tới ba lần, không ai đặt trần chi phí.
> - Kết quả nằm rải rác trong tin nhắn, nên không ai trả lời được câu "đơn của tôi đang ở đâu, ai đang giữ".

**Câu chốt:** Ba chỗ đau là không biết ca đầy, giao lại không có trần, và đơn chờ không ai lo. Đó là ba thứ kiến trúc phải sửa.

**Chuyển:** Vậy đề bài giao cụ thể những gì?

### Slide 4 · Đề bài giao hai bài toán cùng lúc

**Long · khoảng 40 giây** · Chỉ vào: ô xanh trước, rồi ô A, rồi ô B.

> Trước hết là hai khái niệm ở ô xanh. Mỗi lần shipper ghé một địa chỉ gọi là một **điểm dừng**. Một ngày có ba ca: Sáng, Chiều và Tối.
>
> **Bài A**, bên trái, là sức chứa ca. Mỗi shipper đi được ba mươi điểm dừng một ca. Ngày cao điểm, số đơn tăng bốn mươi phần trăm, lên tám nghìn bốn trăm đơn, trong khi công ty tối đa chỉ có một trăm bốn mươi shipper. Câu hỏi của bài A là xếp đơn thế nào để không ca nào nhận quá sức.
>
> **Bài B**, bên phải, là giao thất bại. Mười hai phần trăm đơn giao lần đầu không thành, vì khách vắng nhà, sai địa chỉ hoặc từ chối nhận. Mỗi lần đi giao tốn mười tám nghìn đồng, và tiền giao lại tối đa ba mươi sáu nghìn một đơn. Câu hỏi của bài B là giao lại thế nào để không vượt trần mà vẫn giao được nhiều đơn nhất.

**Câu chốt:** Bài A là sức chứa ca, bài B là trần ba mươi sáu nghìn cho giao lại.

**Chuyển:** Đứng riêng thì đây là hai bài toán. Nhưng khi tính ra số, nhóm thấy chúng là một.

### Slide 5 · Hai bài toán thực ra là một ⭐

**Long · khoảng 50 giây** · Chỉ vào: bốn ô số từ trái sang phải, rồi hai thanh bên dưới, rồi dòng đỏ.

> Đây là phát hiện quan trọng nhất của nhóm. Mời thầy đi theo bốn ô từ trái sang phải:
> 1. Ngày cao điểm có tám nghìn bốn trăm đơn mới.
> 2. Mười hai phần trăm thất bại ở lần đầu, tức khoảng một nghìn đơn.
> 3. Trong số đó, khoảng tám mươi lăm phần trăm là do khách vắng hoặc sai địa chỉ. Những đơn này được giao lại, khoảng tám trăm sáu mươi đơn.
> 4. Mỗi lần giao lại vẫn thất bại một nửa, và hiện nay giao tới ba lần. Cộng hết các lượt lại, mỗi ngày có khoảng **một nghìn rưỡi lượt giao lại**.
>
> Giờ thầy nhìn hai thanh bên dưới. Sức chứa là một trăm bốn mươi shipper, nhân hai ca, nhân ba mươi điểm dừng, ra đúng tám nghìn bốn trăm chỗ. Số chỗ này vừa đủ cho đơn mới. Vì vậy một nghìn rưỡi lượt giao lại chính là phần vượt sức chứa.
>
> Nói cách khác: bài toán thiếu chỗ của A phần lớn do giao thất bại của B gây ra.

**Câu chốt:** Phần thiếu chỗ của A chính là một nghìn rưỡi lượt giao lại của B. Giảm giao thất bại là trả lại chỗ cho ca.

**Bản 7 phút, nói nguyên đoạn này:** Đây là phát hiện chính của nhóm. Đi theo bốn ô: tám nghìn bốn trăm đơn, một nghìn không trăm linh tám đơn thất bại lần đầu, tám trăm năm mươi bảy đơn được giao lại, cộng các lần giao lại thành khoảng một nghìn năm trăm lượt mỗi ngày. Hai thanh bên dưới cho thấy sức chứa vừa đủ cho đơn mới, nên toàn bộ phần giao lại là phần thiếu. Giảm giao thất bại chính là trả chỗ cho ca.

**Chuyển:** Phần thiếu này không rải đều mà dồn vào một ca.

### Slide 6 · Điểm nóng nằm ở ca Tối ⭐

**Long · khoảng 40 giây** · Chỉ vào: số 128% bên trái, rồi thanh ở giữa, rồi ô "Vì sao ca Tối?".

> Con số lớn bên trái là một trăm hai mươi tám phần trăm: ngày cao điểm, nhu cầu ca Tối vượt sức chứa gần ba mươi phần trăm.
>
> Thanh ở giữa giải thích con số đó. Ca Tối có một nghìn tám trăm chỗ. Nhưng có khoảng một nghìn hai trăm đơn mới muốn giao buổi tối, và khoảng một nghìn lượt hẹn lại cũng muốn buổi tối. Tổng cộng khoảng hai nghìn ba trăm.
>
> Bên phải là ba lý do:
> - Ca Tối ít người nhất, sáu mươi shipper, so với một trăm mười ở ca Sáng và ca Chiều.
> - Khách đã vắng nhà ban ngày thì thường hẹn lại buổi tối: bảy mươi phần trăm khách hẹn lại chọn ca Tối.
> - Mười lăm phần trăm đơn mới vốn đã xin giao buổi tối, vì người nhận đi làm.

**Câu chốt:** Va chạm giữa A và B dồn vào ca Tối, ở mức một trăm hai mươi tám phần trăm sức chứa.

**Bản 7 phút, nói nguyên đoạn này:** Giao lại không chia đều cho các ca. Ca Tối ngày cao điểm có một nghìn tám trăm chỗ, nhưng nhu cầu là hai nghìn ba trăm mười, tức một trăm hai mươi tám phần trăm. Lý do ở bên phải: ca Tối ít shipper nhất, và khách đã vắng ban ngày thì hẹn lại buổi tối. Thuật toán một sẽ xử lý đúng điểm này.

**Chuyển:** Từ hai phát hiện này, nhóm rút ra bốn điều hệ thống phải bảo đảm.

### Slide 7 · Hệ thống phải bảo đảm 4 điều

**Long · khoảng 45 giây** · Chỉ vào: dòng tám nhóm người liên quan, rồi bốn thẻ theo thứ tự.

> Nhóm liệt kê tám nhóm người liên quan, từ khách nhận, shop, điều phối, shipper cho tới ban giám đốc, rồi gom mối quan tâm của họ thành bốn yêu cầu:
> 1. **Không nhận quá sức.** Số đơn xếp vào một ca không bao giờ vượt sức chứa, kể cả khi nhiều người cùng xếp một lúc.
> 2. **Giao lại trong hạn mức tiền.** Còn ngân sách thì mới giao lại. Hết ngân sách thì quản lý quyết trong bốn giờ, không quyết thì hoàn hàng.
> 3. **Giao xong phải có bằng chứng**, gọi là POD. Bằng chứng là mã OTP khách đọc cho shipper, hoặc ảnh kiện hàng tại cửa. Hàng hoàn về kho cũng phải có biên nhận của thủ kho.
> 4. **Đơn chờ luôn có người lo.** Đơn tràn ca, đơn chờ khách hẹn, đơn chờ quản lý: lúc nào cũng có một người đang giữ và có một hạn xử lý.
>
> Dòng chữ nhỏ dưới mỗi thẻ là kịch bản dùng để kiểm điều đó.

**Câu chốt:** Bốn điều: không quá sức, trong hạn mức tiền, có bằng chứng, đơn chờ có người lo.

**Chuyển:** Em xin mời bạn Thành trình bày giải pháp.

---

## Phần 2 · Giải pháp và thuật toán (Thành)

### Slide 8 · Ý tưởng chính: mọi đơn đi qua một cửa giữ chỗ

**Thành · khoảng 30 giây** · Chỉ vào: dòng đỏ ở giữa, rồi ba khối thuật toán, rồi các vai trò hai bên.

> Em cảm ơn bạn Long. Giải pháp của nhóm gói trong một câu: mọi đơn đi qua một cửa giữ chỗ.
>
> Hai bên slide là sáu vai trò cùng dùng một hệ thống: điều phối, shipper, khách, chăm sóc khách hàng, thủ kho và quản lý. Ở giữa là ba thuật toán:
> - sổ ca, để giữ chỗ cho từng ca;
> - luật ngân sách, để quyết giao lại hay hoàn hàng;
> - đồng hồ hạn, để không đơn nào bị quên.
>
> Điểm mấu chốt là dòng đỏ: đơn giao lại cũng phải xin chỗ như đơn mới, không có đường vòng.

**Câu chốt:** Mọi đơn đi qua một cửa giữ chỗ, không có đường vòng.

**Chuyển:** Em đi vào từng thuật toán, bắt đầu với sổ ca.

### Slide 9 · Thuật toán 1: Sổ ca ⭐

**Thành · khoảng 50 giây** · Chỉ vào: ô "giống đặt bàn nhà hàng", rồi lưu đồ, rồi dòng cuối slide.

> Cách hiểu dễ nhất là sổ đặt bàn nhà hàng. Mỗi ca có một số bàn, trong đó vài bàn giữ riêng cho khách hẹn lại, và khách mới không được ngồi vào bàn giữ.
>
> Ví dụ: ca Tối trong bản demo có bốn chỗ. Hai mươi lăm phần trăm, tức một chỗ, được giữ cho khách hẹn lại.
>
> Lưu đồ chỉ có hai câu hỏi:
> - **Ca còn chỗ trống không?** Hết chỗ thì đơn vào hàng chờ. Điều phối giữ đơn đó, hạn tới đầu ca kế tiếp.
> - **Nếu là đơn mới, có phải chỗ còn lại chỉ là chỗ giữ không?** Nếu đúng thì đơn mới cũng vào hàng chờ.
>
> Qua được cả hai câu thì đơn được xếp vào ca, và sổ cộng thêm một.
>
> Điều quan trọng nằm ở dòng cuối: kiểm còn chỗ và cộng một nằm trong **cùng một lệnh** của cơ sở dữ liệu. Vì vậy, nếu hai điều phối viên bấm cùng lúc vào chỗ cuối cùng thì chỉ một người thắng, và ca không bao giờ vượt.

**Câu chốt:** Sổ ca giống sổ đặt bàn, có chỗ giữ riêng cho khách hẹn lại, và hai người bấm cùng lúc cũng không làm ca vượt.

**Bản 7 phút, nói nguyên đoạn này:** Thuật toán một là sổ ca, giống sổ đặt bàn nhà hàng. Ca Tối trong demo có bốn chỗ, một chỗ giữ riêng cho khách hẹn lại. Lưu đồ chỉ có hai câu hỏi: ca còn chỗ không, và nếu là đơn mới thì chỗ còn lại có phải chỗ giữ không. Kiểm và cộng nằm trong cùng một lệnh cơ sở dữ liệu, nên hai người bấm cùng lúc cũng không vượt.

**Chuyển:** Để thấy rõ, em chạy thử trên ca Tối ngày mười sáu tháng mười hai.

### Slide 10 · Thuật toán 1 chạy thử: ca Tối 16/12 có 4 chỗ ⭐

**Thành · khoảng 45 giây** · Chỉ vào: chú thích màu, rồi năm bước từ trên xuống, rồi dòng cuối.

> Đây là năm bước của kịch bản S5 trong prototype. Màu xanh là đơn mới, màu cam là khách hẹn lại, ô viền cam là chỗ giữ.
> - Khách 01, 02 và 03 là đơn mới, lần lượt vào ca. Đến đây phần dành cho đơn mới đã đầy: ba trên bốn.
> - Đơn mới của Khách 04 đến. Ca vẫn còn một ô, nhưng ô đó là chỗ giữ, nên Khách 04 vào hàng chờ.
> - Khách 12, người vắng nhà buổi sáng và hẹn lại buổi tối, xin chỗ và vào được chỗ giữ. Ca đầy bốn trên bốn, không vượt.
>
> Dòng cuối cho thấy chuyện gì xảy ra nếu không giữ chỗ: Khách 04 lấy mất chỗ cuối, Khách 12 bị dời sang ca Chiều. Đó lại đúng là giờ khách vắng nhà, nên gần như chắc chắn thất bại thêm lần nữa.

**Câu chốt:** Đơn mới thứ tư phải chờ, khách hẹn lại vào được chỗ giữ, và ca không vượt.

**Bản 7 phút, nói nguyên đoạn này:** Đây là năm bước của kịch bản S5. Ba đơn mới lần lượt vào. Đơn mới thứ tư vào hàng chờ, dù ca còn một ô, vì ô đó là chỗ giữ. Khách 12 hẹn lại buổi tối thì vào được chỗ giữ, ca đầy bốn trên bốn. Nếu không giữ chỗ, Khách 12 bị đẩy sang ca chiều, đúng giờ khách lại vắng.

**Chuyển:** Thuật toán hai trả lời câu hỏi: giao thất bại thì làm gì.

### Slide 11 · Thuật toán 2: Giao thất bại, xét số tiền còn lại ⭐

**Thành · khoảng 50 giây** · Chỉ vào: ô "vé giao lại", rồi lưu đồ từ trên xuống.

> Cách hiểu dễ nhất là mỗi đơn có hai "vé giao lại". Lần đi giao đầu tiên không tính vào ngân sách. Mỗi lần giao lại trừ mười tám nghìn, nên ba mươi sáu nghìn đúng bằng hai vé. Tiền này là chi phí của chính công ty: cước shop trả đã gồm hai lần giao lại, nên không thu thêm của ai, và shipper cũng không được trả thêm khi giao lại.
>
> Lưu đồ chạy như sau. Shipper báo giao không thành, kèm lý do và bằng chứng đã tới nơi: vị trí gần địa chỉ, và với khách vắng thì phải đã gọi khách.
> - **Khách từ chối nhận:** giao lại cũng vô ích, nên hoàn hàng luôn.
> - **Khách vắng hoặc sai địa chỉ:** hệ thống xét xem còn đủ tiền cho một lần nữa không.
>   - Còn tiền thì gửi link cho khách tự chọn ca. Lựa chọn của khách lại đi qua sổ ca của thuật toán một. Riêng đơn sai địa chỉ thì không gửi link: chăm sóc khách hàng gọi xác minh rồi đặt ca hộ.
>   - Hết tiền thì chỉ khi shop yêu cầu giao thêm và chịu phí lần đó, quản lý mới duyệt, hạn bốn giờ. Không duyệt hoặc quá hạn thì hoàn hàng, shop trả phí hoàn.
>
> Nhóm tính theo tiền chứ không đếm số lần, vì đề cho trần bằng tiền, và chi phí mỗi lần giao có thể thay đổi.

**Câu chốt:** Mỗi đơn có hai vé giao lại. Hết vé thì quản lý quyết trong bốn giờ.

**Bản 7 phút, nói nguyên đoạn này:** Thuật toán hai trả lời: giao thất bại thì làm gì. Mỗi đơn có hai vé giao lại, cước shop đã gồm nên công ty chịu; shipper không được trả thêm, và báo thất bại phải kèm vị trí, cuộc gọi. Khách từ chối thì hoàn luôn. Khách vắng hay sai địa chỉ thì xét còn tiền không: còn thì gửi link cho khách tự chọn ca, lựa chọn đó lại qua sổ ca; hết thì chỉ khi shop yêu cầu, quản lý mới duyệt trong bốn giờ. Nhóm tính theo tiền vì đề cho trần bằng tiền.

**Chuyển:** Em chạy thử với một khách không may: vắng nhà cả ba lần.

### Slide 12 · Thuật toán 2 chạy thử: Khách 07 vắng nhà 3 lần ⭐

**Thành · khoảng 45 giây** · Chỉ vào: bốn thẻ theo giờ và thanh cam, rồi hai dòng cuối.

> Đây là kịch bản S3: Khách 07 vắng nhà cả ba lần trong một ngày. Thanh cam là số tiền giao lại còn lại.
> - **Tám giờ sáng**, lần một, khách vắng. Lần đầu chưa trừ tiền. Còn đủ nên gửi link, khách chọn ca Chiều.
> - **Một giờ chiều**, lần hai, lại vắng. Trừ mười tám nghìn, còn mười tám nghìn. Gửi link, khách chọn ca Tối.
> - **Sáu giờ tối**, lần ba, vẫn vắng. Trừ nốt mười tám nghìn, hết tiền. Đơn chuyển cho quản lý, hạn mười giờ tối.
> - Quản lý không duyệt. Đơn hoàn về kho, thủ kho ký biên nhận.
>
> Tổng tiền giao lại đúng ba mươi sáu nghìn, không vượt trần.
>
> Thêm một chi tiết: ở lần hai, nhóm cố ý tắt cổng SMS. Shipper vẫn bấm được bình thường. Tin nhắn nằm chờ trong hộp gửi, rồi được gửi bù khi có mạng lại, và không bị gửi trùng.

**Câu chốt:** Khách 07 vắng ba lần: chi đúng bằng trần, và SMS lỗi không làm mất tin.

**Bản 7 phút, nói nguyên đoạn này:** Kịch bản S3: Khách 07 vắng cả ba lần. Thanh cam là tiền còn lại. Lần một chưa trừ, lần hai còn mười tám nghìn, lần ba hết tiền nên chuyển quản lý, hạn mười giờ tối, rồi hoàn về kho. Tổng chi đúng bằng trần. Ở lần hai, nhóm tắt cổng SMS: shipper vẫn bấm được, tin nhắn được gửi bù sau, không trùng.

**Chuyển:** Thuật toán ba lo phần còn lại: những đơn đang phải chờ.

### Slide 13 · Thuật toán 3: Không đơn nào bị bỏ quên ⭐

**Thành · khoảng 60 giây** · Chỉ vào: hàng trên, rồi nhánh rẽ xuống, rồi các ô cam, rồi khung ba đồng hồ bên phải.

> Hàng trên là đường đi thuận lợi: xếp ca, đi giao, có bằng chứng. Khi giao thất bại, đơn rẽ xuống theo luật ngân sách của thuật toán hai.
>
> Các ô màu cam là những chỗ đơn phải chờ: chờ xếp ca, chờ khách hẹn, chờ quản lý, chờ hoàn hàng. Ô nào cũng ghi rõ **ai đang giữ đơn** và **hạn tới bao giờ**.
>
> Bên phải là ba đồng hồ tự chạy:
> 1. **Đồng hồ chờ khách.** Sau hai mươi bốn giờ khách chưa chọn ca, đơn chuyển cho chăm sóc khách hàng gọi. Thêm hai mươi bốn giờ nữa vẫn không liên lạc được thì hoàn hàng.
> 2. **Đồng hồ chờ quản lý.** Sau bốn giờ quản lý chưa quyết, đơn tự chuyển sang hoàn hàng.
> 3. **Đồng hồ hết ca**, có hai trường hợp:
>    - Đơn **chưa nhận hàng** thì quay về chờ xếp lại, và không bị trừ tiền, vì ca quá tải là lỗi của công ty chứ không phải của khách.
>    - Đơn **đang giao** mà shipper chưa báo kết quả thì chuyển cho điều phối gọi đối soát, hạn là đầu ca sau. Hệ thống không tự đánh là thất bại, vì có thể hàng đã giao rồi mà shipper quên bấm. Đối soát xong, nếu hàng chưa tới khách và đã về kho thì hủy lượt đó, hoàn tiền vào ngân sách, đơn về chờ xếp lại: khách không mất vé vì lỗi của công ty.

**Câu chốt:** Đơn chờ nào cũng có người giữ và có hạn. Ba đồng hồ tự chạy, kể cả với đơn đang giao lúc hết ca.

**Bản 7 phút, nói nguyên đoạn này:** Thuật toán ba bảo đảm không đơn nào bị quên. Hàng trên là đường giao thuận lợi; giao thất bại thì rẽ xuống theo luật ngân sách. Các ô cam là chỗ đơn đang chờ, ô nào cũng ghi ai giữ và hạn bao lâu. Bên phải là ba đồng hồ tự chạy: hai mươi bốn giờ cho khách, bốn giờ cho quản lý, và hết ca: đơn chưa nhận hàng quay về chờ xếp lại, còn đơn đang giao mà shipper chưa báo kết quả thì chuyển cho điều phối gọi đối soát, có hạn là đầu ca sau; hàng về kho thì hủy lượt, hoàn tiền.

**Chuyển:** Giờ em ghép cả ba thuật toán trên cùng một đơn.

### Slide 14 · Theo chân một đơn: Khách 11 từ sáng tới tối

**Thành · khoảng 40 giây** · Chỉ vào: năm hàng theo giờ, cột thuật toán bên phải, rồi ảnh điện thoại.

> Đây là đơn của Khách 11, theo dõi từ sáng tới tối:
> - **Bảy giờ sáng**, điều phối xếp đơn vào ca Sáng. Thuật toán một thấy ca còn chỗ.
> - **Tám giờ**, shipper tới nơi, khách vắng nhà. Thuật toán hai thấy đơn còn tiền, nên gửi link.
> - Khách bấm link trên điện thoại, màn hình bên phải, và chọn buổi tối. Thuật toán một cho đơn vào chỗ giữ của ca Tối. Trong lúc chờ khách chọn, thuật toán ba ghi rõ đơn có người giữ và hạn hai mươi bốn giờ.
> - **Sáu giờ tối**, shipper giao lần hai, trừ mười tám nghìn. Khách đọc mã OTP, đơn kết thúc và có bằng chứng.

**Câu chốt:** Ba thuật toán cùng chạy trên một đơn của Khách 11.

**Chuyển:** Em xin mời bạn Long trình bày phần kiến trúc.

---

## Phần 3 · Kiến trúc (Long)

### Slide 15 · Từ hiện trạng tới đích: 6 khoảng cách cần lấp (TOGAF)

**Long · khoảng 40 giây** · Chỉ vào: ô giải thích TOGAF, rồi ba cột từ trái sang phải.

> Em cảm ơn bạn Thành. Phần kiến trúc dùng TOGAF. TOGAF là khung các bước thiết kế kiến trúc doanh nghiệp. Nhóm dùng bốn bước của nó: hiểu hiện trạng, vẽ đích, tìm khoảng cách, lập lộ trình.
>
> - Cột trái là hiện trạng: Excel, Zalo, giao lại đến khi được, không ai theo dõi đơn đang chờ.
> - Cột phải là đích.
> - Cột giữa là sáu khoảng cách cần lấp: mã đơn thống nhất kèm nhật ký, bằng chứng giao hàng dạng số, sổ sức chứa, phân tuyến theo ca, giao lại theo ngân sách, và đổi hàng kèm bảng KPI.
>
> Sáu khoảng cách được xếp theo thứ tự phụ thuộc. Ví dụ: phải có sổ ca thì mới cho khách tự hẹn được, vì trang hẹn chỉ hiện những ca còn chỗ.

**Câu chốt:** Sáu khoảng cách xếp theo thứ tự phụ thuộc, và thứ tự đó trở thành lộ trình ở cuối bài.

**Chuyển:** Kiến trúc đích được vẽ bằng ArchiMate.

### Slide 16 · Kiến trúc nhìn theo 4 tầng (ArchiMate)

**Long · khoảng 40 giây** · Chỉ vào: bốn tầng từ trên xuống cùng cột câu hỏi bên phải, rồi dòng nguồn ở cuối.

> ArchiMate là ngôn ngữ chuẩn để vẽ kiến trúc. Nhóm vẽ đủ bốn tầng, mỗi tầng trả lời một câu hỏi ở cột bên phải:
> - **Tầng động cơ** trả lời câu "vì sao": tám nhóm người, ba vấn đề, bốn yêu cầu, và hai nguyên tắc là kiểm ở một chỗ và mọi ngưỡng là tham số.
> - **Tầng nghiệp vụ** trả lời câu "ai làm gì".
> - **Tầng ứng dụng** trả lời câu "phần mềm nào".
> - **Tầng hạ tầng** trả lời câu "chạy ở đâu".
>
> Tầng dưới phục vụ tầng trên. Toàn bộ mô hình được sinh từ một file nguồn, mở được bằng phần mềm Archi. Script kiểm tự động hơn hai mươi nghìn phép kiểm, không có lỗi. Nhờ vậy tên trên sơ đồ, trên slide và trong code là một.

**Câu chốt:** Bốn tầng, mỗi tầng trả lời một câu hỏi, và mô hình được kiểm tự động.

**Chuyển:** Em đi nhanh qua từng tầng.

### Slide 17 · Tầng nghiệp vụ (bản 7 phút bỏ qua)

**Long · khoảng 20 giây** · Chỉ vào: mũi tên từ "xử lý thất bại" quay về "xếp ca".

> Tầng nghiệp vụ có năm vai trò trong công ty và ba quy trình nối nhau: xếp ca, giao hàng, xử lý thất bại. Ngoài ra có bốn dịch vụ mà shop và khách nhìn thấy. Thầy để ý mũi tên từ "xử lý thất bại" quay về "xếp ca": đó chính là vòng giữa A và B, được vẽ ngay trên mô hình.

**Câu chốt:** Mũi tên quay về xếp ca chính là vòng A và B.

### Slide 18 · Tầng ứng dụng: 7 khối, 14 dịch vụ, 3 bảng dữ liệu

**Long · khoảng 40 giây** · Chỉ vào: ba bảng dữ liệu bên phải, lần lượt từng bảng.

> Tầng ứng dụng có bảy khối phần mềm và mười bốn dịch vụ. Mỗi dịch vụ ứng với đúng một API của prototype, nên mô hình và code không thể lệch nhau mà không bị phát hiện.
>
> Điều cần nhớ là ba bảng dữ liệu bên phải. Mỗi bảng giữ một yêu cầu:
> - **Sổ ca** lưu sức chứa, số chỗ đã đặt cho đơn mới và cho đơn giao lại, và số chỗ giữ. Bảng này giữ yêu cầu một.
> - **Ngân sách giao lại** lưu trần tiền, số đã tiêu, và việc đã được duyệt thêm hay chưa. Bảng này giữ yêu cầu hai.
> - **Bảng đơn** lưu trạng thái, người đang giữ và hạn xử lý. Bảng này giữ yêu cầu bốn.

**Câu chốt:** Ba bảng dữ liệu giữ ba yêu cầu: sổ ca, ngân sách, đơn.

### Slide 19 · Tầng hạ tầng (bản 7 phút bỏ qua)

**Long · khoảng 25 giây** · Chỉ vào: ba ô.

> Tầng hạ tầng là một ứng dụng chia module, chưa tách thành microservice. Có hai lý do: đội IT nhỏ, và lệnh giữ chỗ cần đơn với sổ ca nằm trong cùng một giao dịch. Để hoạt động chín mươi chín phẩy năm phần trăm thời gian trong ca, hệ thống cần ít nhất hai bản ứng dụng và một cơ sở dữ liệu có bản dự phòng. Trong prototype, cơ sở dữ liệu được thay bằng bộ nhớ, SMS được thay bằng hộp thư giả lập, và bản demo đang chạy trên cloud.

**Câu chốt:** Một ứng dụng chia module, vì lệnh giữ chỗ cần một giao dịch.

### Slide 20 · Quy trình chính: nhận đơn và xếp ca (BPMN)

**Long · khoảng 40 giây** · Chỉ vào: chú thích ký hiệu, rồi số 1, số 2 (ô khoanh đỏ), số 3, và cuối cùng số 4.

> Quy trình được vẽ bằng BPMN, ký pháp chuẩn để vẽ quy trình nghiệp vụ. Hình tròn là sự kiện, hình chữ nhật là việc cần làm, hình thoi là chỗ rẽ nhánh, và mỗi làn ngang là một người.
>
> Đây là quy trình chính, nhận đơn và xếp ca:
> 1. Số một là lô đơn mới từ shop, gồm cả đơn đổi hàng.
> 2. Số hai, ô khoanh đỏ, là cửa giữ chỗ. Thuật toán một chạy ở đây.
> 3. Hết chỗ thì sang số ba: đơn vào hàng chờ, điều phối giữ, có hạn.
> 4. Số bốn quan trọng nhất: đơn giao thất bại hoặc hết ca chưa giao đều quay lại đúng cửa giữ chỗ này.
>
> Không có đường tắt nào bỏ qua sổ ca.

**Câu chốt:** Ô khoanh đỏ là cửa giữ chỗ, và đơn thất bại quay lại đúng cửa này.

### Slide 21 · Quy trình ngoại lệ: xử lý giao thất bại (BPMN)

**Long · khoảng 40 giây** · Chỉ vào: năm số theo thứ tự.

> Quy trình ngoại lệ là xử lý giao thất bại. Năm số trên hình khớp với lưu đồ thuật toán hai:
> 1. Ngay khi shipper báo thất bại, hệ thống xét lý do và ngân sách.
> 2. Gửi link hẹn lại qua hộp gửi, nên SMS lỗi cũng không chặn shipper.
> 3. Khách không phản hồi sau hai mươi bốn giờ thì chăm sóc khách hàng gọi.
> 4. Hết ngân sách thì quản lý duyệt trong bốn giờ.
> 5. Hoàn hàng: thủ kho xác nhận, có biên nhận.
>
> Nhóm có tổng cộng ba quy trình. Quy trình thứ ba là giao hàng và ghi bằng chứng, nằm trong báo cáo.

**Câu chốt:** Năm bước của quy trình ngoại lệ khớp với lưu đồ thuật toán hai.

**Chuyển:** Em xin mời bạn Thành giải thích vì sao nhóm chọn cách làm này.

---

## Phần 4 · Vì sao chọn cách này (Thành)

### Slide 22 · Nhóm chấm phương án thế nào: 5 tiêu chí chốt trước khi chấm

**Thành · khoảng 45 giây** · Chỉ vào: năm tiêu chí bên trái, rồi bốn bước bên phải, rồi phép tính ví dụ.

> Mỗi quyết định kiến trúc được ghi thành một ADR, nghĩa là một bản ghi quyết định gồm bối cảnh, các phương án, lý do chọn, và cái giá phải trả.
>
> Để không chọn theo cảm tính, nhóm làm bốn bước:
> 1. **Chốt năm tiêu chí và trọng số trước khi nhìn phương án.** Nặng nhất là đáp ứng bốn yêu cầu, ba mươi phần trăm. Tiếp theo là đổi chính sách không phải sửa code, và dễ vận hành, mỗi tiêu chí hai mươi phần trăm. Cuối cùng là chịu được ngày cao điểm, và dễ kiểm thử, mỗi tiêu chí mười lăm phần trăm.
> 2. **Loại** phương án không qua yêu cầu bắt buộc.
> 3. **Chấm** từ một đến năm cho từng ô, script tính tổng có trọng số. Ví dụ ở góc dưới ra bốn phẩy năm mươi.
> 4. **Thử đổi** từng trọng số lên hoặc xuống mười điểm phần trăm, xem kết quả có đổi không. Bước này gọi là phân tích độ nhạy.
>
> Hai phương án chênh nhau dưới không phẩy ba điểm thì coi là hòa, và chọn theo tiêu chí một.

**Câu chốt:** Trọng số chốt trước khi chấm, và điểm do script tính.

### Slide 23 · Quyết định 1: giữ chỗ ngay trong CSDL ⭐

**Thành · khoảng 55 giây** · Chỉ vào: biểu đồ, rồi ba dòng phương án, rồi ô đánh đổi, rồi ô xem lại.

> Quyết định một là làm sổ ca thế nào để không bao giờ vượt. Có ba phương án. Cả ba đều không vượt sức chứa, chỉ khác cách làm:
> - **Phương án một** chốt danh sách trước ca. Cách này tối ưu tuyến tốt, nhưng không nhận được đơn hẹn lại phát sinh trong ngày.
> - **Phương án ba** dùng bộ đếm phân tán. Đây là cách nhanh nhất, nhưng sổ ca và đơn nằm ở hai nơi, và công ty phải vận hành thêm một hệ thống.
> - **Phương án hai**, nhóm chọn, được bốn phẩy năm mươi điểm, hơn phương án kế tiếp một phẩy một. Mỗi lần xếp đơn là một lệnh "cộng một nếu còn chỗ" trên dòng sổ của ca, ngay trong cơ sở dữ liệu.
>
> Cái giá phải trả:
> - Tối ưu tuyến chỉ còn trong phạm vi từng ca.
> - Đầu ca nhiều người cùng ghi vào một dòng sổ. Nhóm ước tính tám nghìn bốn trăm lệnh mất khoảng bốn mươi hai giây, vẫn trong giới hạn năm phút.
>
> Khi nào xem lại: nếu xếp lô mất quá ba phút, hoặc vượt khoảng ba mươi nghìn đơn một ngày, thì chia sổ theo quận.

**Câu chốt:** Nhóm chọn giữ chỗ trong cơ sở dữ liệu, bốn phẩy năm mươi điểm. Cái giá là nghẽn đầu ca, vẫn trong năm phút.

**Bản 7 phút, nói nguyên đoạn này:** Quyết định một là làm sổ ca thế nào. Phương án một chốt danh sách trước ca, không nhận được đơn hẹn lại trong ngày. Phương án ba nhanh nhưng khó vận hành. Nhóm chọn phương án hai, giữ chỗ ngay trong cơ sở dữ liệu, bốn phẩy năm mươi điểm. Cái giá là đầu ca có thể nghẽn ở một dòng sổ, ước tính vẫn trong năm phút.

### Slide 24 · Quyết định 2–4: ngân sách, hộp gửi tin, nhật ký

**Thành · khoảng 50 giây** · Chỉ vào: ba thẻ, mỗi thẻ chỉ thêm dòng "xem lại khi".

> Ba quyết định còn lại:
> - **Quyết định hai:** giao lại theo ngân sách và cho khách tự hẹn ca. Phương án này chỉ hơn phương án "điều phối xếp lại" không phẩy hai lăm điểm, dưới ngưỡng không phẩy ba, nên là hòa và được chọn theo tiêu chí một. Nhóm nói thẳng đây là quyết định yếu nhất, nên lộ trình bắt buộc thí điểm trước. Nếu dưới khoảng bốn mươi phần trăm khách dùng link thì bỏ phần tự hẹn.
> - **Quyết định ba:** gửi tin qua hộp gửi, gọi là outbox. Đây chính là điều thầy vừa thấy ở Khách 07: SMS lỗi không bắt shipper chờ, tin không mất, và không gửi trùng.
> - **Quyết định bốn:** lưu trạng thái đơn và nhật ký trong cùng một giao dịch, nên mọi thay đổi đều có dấu vết.
>
> Mỗi thẻ đều ghi khi nào phải xem lại quyết định đó.

**Câu chốt:** Quyết định hai thắng sát nút, nên phải thí điểm trước.

**Chuyển:** Phần cuối của em là kiểm chứng.

---

## Phần 5 · Kiểm chứng (Thành)

### Slide 25 · Một yêu cầu đi xuyên mọi mô hình (truy vết) ⭐

**Thành · khoảng 40 giây** · Chỉ vào: cột đỏ từ trên xuống, rồi hai dòng "đọc từ trên xuống" và "đọc từ dưới lên".

> Truy vết nghĩa là nối một yêu cầu qua mọi mô hình cho tới phép thử. Đề yêu cầu ít nhất ba yêu cầu, nhóm làm cả bốn.
>
> Em đọc cột đỏ, yêu cầu không nhận quá sức. Đi từ mục tiêu số một, xuống bước BPMN cửa giữ chỗ, rồi khối phần mềm sổ ca, rồi quyết định một, tới bốn kịch bản test và ba rủi ro liên quan.
>
> Đọc từ trên xuống, ta biết mục tiêu này được bảo đảm bằng gì. Đọc từ dưới lên, ta biết nếu một test hỏng thì mục tiêu nào bị ảnh hưởng.

**Câu chốt:** Yêu cầu nào cũng đi được tới một phép thử tự động.

**Bản 7 phút, nói nguyên đoạn này:** Phần kiểm chứng. Nhóm truy vết cả bốn yêu cầu. Cột đỏ là yêu cầu không nhận quá sức: từ mục tiêu, xuống bước BPMN cửa giữ chỗ, khối sổ ca, quyết định một, tới bốn kịch bản test. Đọc ngược lên thì biết test hỏng ảnh hưởng mục tiêu nào.

### Slide 26 · Prototype chạy thật: mở được trên điện thoại

**Thành · khoảng 40 giây** · Chỉ vào: ba ảnh màn hình, rồi mã QR, rồi ô "Demo trên lớp".

> Prototype đang chạy thật trên cloud, quét mã QR là mở được. Mỗi vai trò có một màn hình:
> - Điều phối thấy ca Sáng kín chỗ và ca Tối giữ một chỗ cho khách hẹn lại.
> - Khách tự chọn ca trên điện thoại.
> - Quản lý thấy đơn hết ngân sách đang chờ quyết định, hạn mười giờ tối.
>
> Nếu thầy cho phép, em demo hai luồng. Luồng chính: xếp ca, đi giao, khách đọc OTP. Luồng ngoại lệ: khách vắng ba lần, chuyển quản lý, rồi hoàn hàng. Laptop đóng vai điều phối, điện thoại đóng vai shipper và khách, hai bên tự đồng bộ.

**Câu chốt:** Quét QR là mở được prototype, mỗi vai trò có một màn hình.

### Slide 27 · Kết quả kiểm thử: kịch bản demo cũng là test tự động ⭐

**Thành · khoảng 50 giây** · Chỉ vào: bốn số lớn, rồi bảng kịch bản bên dưới.

> Bốn con số:
> 1. **Một trăm linh ba trên một trăm linh ba** phép thử tự động đạt, chạy lại bằng một lệnh.
> 2. **Một trăm ba mươi mốt bước** trong tám kịch bản. Nút "Kịch bản mẫu" trên giao diện chạy đúng các bước này, nên những gì thầy thấy khi demo cũng chính là test.
> 3. **Một phẩy ba giây** để xếp tám nghìn bốn trăm đơn và sắp tuyến, trong khi yêu cầu là dưới năm phút. Số này đo khi dữ liệu nằm trong bộ nhớ nên là mức thấp nhất. Trên cơ sở dữ liệu thật, nhóm ước khoảng bốn mươi hai giây.
> 4. **Không lần nào** vượt sức chứa, trong mọi phép thử.
>
> Bảng bên dưới là các kịch bản: luồng chính có bằng chứng; hai ngoại lệ là ca đầy và khách vắng ba lần; ba kịch bản đổi giả định; kịch bản va chạm ở ca Tối; và kịch bản chống báo thất bại giả, đối soát hết ca.

**Câu chốt:** Một trăm linh ba trên một trăm linh ba, một trăm ba mươi mốt bước, một phẩy ba giây, không lần nào vượt. Demo cũng là test.

**Bản 7 phút, nói nguyên đoạn này:** Bốn con số: một trăm linh ba trên một trăm linh ba phép thử đạt; một trăm ba mươi mốt bước trong tám kịch bản, cũng là các bước của nút Kịch bản mẫu, nên demo cũng là test; một phẩy ba giây để xếp tám nghìn bốn trăm đơn và sắp tuyến, đo trong bộ nhớ nên là mức thấp nhất; và không lần nào vượt sức chứa.

### Slide 28 · Nếu giả định thay đổi: mọi ngưỡng là tham số ⭐

**Thành · khoảng 60 giây** · Chỉ vào: biểu đồ, rồi câu dưới biểu đồ, rồi bảng năm dòng bên phải.

> Đề nói thầy sẽ đổi một giả định, nên nhóm đã tính sẵn.
>
> Trường hợp khó nhất nằm ở biểu đồ: ngày cao điểm, ca Tối mất hai mươi phần trăm người, chỉ còn khoảng một nghìn bốn trăm chỗ, trong khi cần khoảng một nghìn bảy trăm. Vì vậy lúc nào cũng có **ba trăm đơn phải chờ**.
>
> Ba cặp cột là ba mức giữ chỗ:
> - Giữ **không**: cả ba trăm đơn phải chờ đều là khách hẹn lại.
> - Giữ **không phẩy ba ba**: cả ba trăm đều là đơn mới.
> - Giữ **không phẩy hai lăm**: chia ra khoảng một trăm tám mươi đơn mới và một trăm hai mươi đơn hẹn lại.
>
> Bài học là **giữ chỗ không tạo thêm chỗ, nó chỉ chọn ai phải chờ**. Nhóm ưu tiên khách hẹn lại, vì nếu bị đẩy sang ban ngày thì họ dễ thất bại lần nữa và tốn thêm tiền. Nhưng nhóm chọn không phẩy hai lăm chứ không phải không phẩy ba ba, vì tỷ lệ khách chọn ca Tối chưa được đo thật.
>
> Bảng bên phải là năm trường hợp khác đã tính sẵn: thiếu hai mươi phần trăm shipper, tỷ lệ giao lần đầu không tăng, khách không dùng link, chín mươi phần trăm khách chọn Tối, và ngân sách giảm còn mười tám nghìn. Điểm chung của cả năm trường hợp: mọi ngưỡng là tham số, quản lý đổi trên màn hình, không phải sửa code.

**Câu chốt:** Giữ chỗ không tạo thêm chỗ, chỉ chọn ai phải chờ. Mọi ngưỡng là tham số.

**Bản 7 phút, nói nguyên đoạn này:** Nếu thầy đổi giả định: trường hợp khó nhất là ca Tối mất hai mươi phần trăm người, luôn có ba trăm đơn phải chờ. Giữ chỗ không tạo thêm chỗ, chỉ chọn ai phải chờ; nhóm ưu tiên đơn hẹn lại vì bị đẩy thì dễ thất bại lần nữa. Bảng bên phải là năm trường hợp đã tính sẵn. Mọi ngưỡng là tham số, quản lý đổi trên màn hình, không sửa code. Em mời bạn Long.

**Chuyển:** Em xin mời bạn Long trình bày lộ trình và kết luận.

---

## Phần 6 · Lộ trình và kết luận (Long)

### Slide 29 · Triển khai 4 bước, bước nào cũng có lợi ngay ⭐

**Long · khoảng 55 giây** · Chỉ vào: bốn bước từ trái sang phải, rồi hàng điều kiện nghiệm thu, rồi ô thí điểm.

> Em cảm ơn bạn Thành. Sáu khoảng cách được lấp trong bốn bước. Mỗi bước là một mốc ổn định, mà TOGAF gọi là plateau. Bước nào cũng có lợi ngay, nên dự án dừng ở đâu thì công ty cũng tốt hơn trước.
> 1. **Bước một:** mã đơn, nhật ký, bằng chứng giao hàng dạng số. Bỏ được tin nhắn Zalo, chăm sóc khách hàng tra được đơn.
> 2. **Bước hai:** sổ ca và phân tuyến theo ca. Từ đây không còn xếp quá sức.
> 3. **Bước ba**, tô đỏ: giao lại theo ngân sách và khách tự hẹn. Bước này phải thí điểm ở Đống Đa trong bốn tuần, hai quận còn lại làm đối chứng, vì quyết định hai thắng sát nút. Thí điểm đo ba thứ: tỷ lệ giao thành công lần đầu, tỷ lệ khách mở link, và tỷ lệ khách chọn ca Tối. Nếu dưới bốn mươi phần trăm khách dùng link thì bỏ phần tự hẹn, chỉ giữ ngân sách.
> 4. **Bước bốn:** đổi hàng có thu hồi kiện cũ, và bảng KPI.
>
> Hàng dưới là điều kiện nghiệm thu đo được của từng bước. Ví dụ, bước hai phải xếp được tám nghìn bốn trăm đơn dưới năm phút trên PostgreSQL thật.

**Câu chốt:** Bốn bước, bước nào cũng có lợi ngay, và bước ba thí điểm trước.

**Bản 7 phút, nói nguyên đoạn này:** Sáu khoảng cách được lấp trong bốn bước, bước nào cũng có lợi ngay. Bước một có mã đơn và bằng chứng giao số. Bước hai có sổ ca. Bước ba tô đỏ vì phải thí điểm ở Đống Đa bốn tuần, do quyết định hai thắng sát nút. Bước bốn là đổi hàng và KPI. Mỗi bước có điều kiện nghiệm thu đo được.

### Slide 30 · 8 rủi ro và cách đỡ

**Long · khoảng 45 giây** · Chỉ vào: lưới bên trái và hai chấm ở hàng trên, rồi danh sách bên phải.

> Tám rủi ro được đặt trên lưới: trục đứng là xác suất, trục ngang là tác động. Hai rủi ro xác suất cao nhất nằm ở hàng trên:
> - **Hẹn lại dồn vào ca Tối.** Rủi ro này nằm trong kiến trúc: đã có tham số giữ chỗ để nâng lên, và KPI báo sớm.
> - **Nhân viên ngại bỏ Excel và Zalo.** Rủi ro này nằm ngoài phần mềm, nên được xử lý bằng thứ tự lộ trình: bước một cho họ lợi ích ngay, và chạy song song hai tuần.
>
> Cột phải là cách đỡ từng rủi ro. Ví dụ: nghẽn sổ đầu ca thì chia sổ theo quận; nhà cung cấp SMS nghẽn thì đã có hộp gửi. Trong báo cáo, mỗi rủi ro còn ghi dấu hiệu sớm và người chịu trách nhiệm.

**Câu chốt:** Hai rủi ro xác suất cao nhất đều đã có cách đỡ.

### Slide 31 · Kết luận và hướng phát triển

**Long · khoảng 45 giây** · Chỉ vào: ba cột từ trái sang phải.

> Để kết luận, em đọc ba cột.
> - **Làm được:** nhóm chỉ ra A và B là một vòng, và cắt vòng đó ở một chỗ là sổ ca dùng chung. Bốn quyết định có tiêu chí chốt trước, nói rõ chỗ yếu và khi nào cần xem lại. Một bộ tên dùng thống nhất từ mô hình tới code, và một trăm linh ba trên một trăm linh ba phép thử đạt.
> - **Hạn chế, nói thẳng:** số liệu là giả định, cần thí điểm để đo thật. Tốc độ mới đo trong bộ nhớ. Thuật toán sắp tuyến còn đơn giản.
> - **Hướng phát triển:** định tuyến có khung giờ cho phần đơn đã chốt đầu ca; hỗ trợ shipper mất mạng, tức biến thể C; và tích hợp Zalo OA thật cùng đối soát tiền thu hộ.

**Câu chốt:** Làm được, hạn chế, hướng phát triển: mỗi cột ba ý.


### Slide 32 · Cảm ơn

**Long · khoảng 15 giây** · Chỉ vào: mã QR.

> Phần trình bày của nhóm em đến đây là hết. Em cảm ơn thầy và các bạn đã lắng nghe. Mã QR trên màn hình mở được prototype và mã nguồn. Nhóm em xin mời thầy đặt câu hỏi.

---

## Phụ lục A · Những con số cần thuộc

| Số | Nghĩa là gì | Tra ở đâu |
|---|---|---|
| 6.000 → 8.400 | Đơn mỗi ngày, ngày thường → cao điểm (+40%) | Bảng 3.1 |
| 140 × 2 × 30 = 8.400 | Sức chứa ngày cao điểm: shipper × ca × điểm dừng | Mục 3.3 |
| 12%, trong đó 60% vắng nhà | Tỷ lệ thất bại lần đầu và nguyên nhân chính | Bảng 3.1 |
| 18.000đ / 36.000đ | Chi phí L&T tự chịu cho một lần giao / trần chi phí giao lại nội bộ mỗi đơn (2 "vé"; cước shop đã gồm, GD-25) | Bảng 3.1 |
| ≤ 300 m · 2 tin/đơn | Bằng chứng khi báo thất bại (GD-26) · tin báo ca và tin OTP | Mục 9.3, Bảng 3.1 |
| 1.500 → 685 | Lượt giao lại mỗi ngày: hiện trạng → đích; 1.500 cũng là phần thiếu chỗ | Bảng 3.2 |
| 27,0 → 17,4 triệu | Chi phí phát sinh mỗi ngày; tiết kiệm ròng 9,6 triệu | Bảng 3.2 |
| 128% | Nhu cầu so với sức chứa ca Tối (2.310 / 1.800), cách làm hiện nay | Bảng 3.3 |
| 0,25 | Tỷ lệ chỗ ca Tối giữ riêng cho khách hẹn lại; demo = 1 chỗ | Mục 9.2 |
| 300 | Đơn luôn phải chờ khi ca Tối mất 20% người, ở mọi mức giữ chỗ | Bảng 9.1 |
| 4,50 · 3,95 · 4,25 · 4,45 | Điểm phương án được chọn của 4 quyết định | Bảng 7.1 |
| 0,25 < 0,3 | Quyết định 2 thắng trong vùng hòa, nên phải thí điểm | Mục 7.2 |
| 10 trạng thái, 18 chuyển | Máy trạng thái của đơn | Bảng 6.1 |
| 103/103 · 8 kịch bản · 131 bước | Kết quả kiểm thử | Mục 8.2 |
| 1,3 giây · ~42 giây · 5 phút | Đo trong bộ nhớ · ước trên CSDL thật · ngưỡng yêu cầu | Bảng 8.3 |
| 26.940 | Số phép kiểm tự động trên mô hình, 0 lỗi | Mục 6.1 |
| 4 tuần · 40% | Thời gian thí điểm · ngưỡng khách dùng link | Mục 10.2 |

## Phụ lục B · Khi thầy đổi một giả định

Mở slide 28 và trả lời theo bốn bước:

1. **Giả định nào đổi.** Nhắc lại cho rõ: "Nếu số … giảm từ … xuống …".
2. **Con số nào đổi theo.** Lấy từ bảng bên phải slide 28. Nếu không có trong bảng thì tính theo công thức ở slide 5: số lượt giao lại bằng số đơn được giao lại, nhân với một cộng tỷ lệ thất bại cộng bình phương tỷ lệ thất bại, cứ thế theo số lần giao lại.
3. **Hệ thống phản ứng thế nào.** Đơn dư vào hàng chờ có người giữ và có hạn; KPI báo sớm; không ca nào bị xếp vượt.
4. **Có phải sửa code không.** Không. Số shipper, ngân sách, tỷ lệ giữ chỗ, các hạn hai mươi bốn giờ và bốn giờ đều là tham số, quản lý đổi trên màn hình.

**Ví dụ 1. "Nếu ca Tối mất 20% người thì sao?"**

> Ca Tối cao điểm còn khoảng một nghìn bốn trăm chỗ, trong khi cần khoảng một nghìn bảy trăm, nên luôn có ba trăm đơn phải chờ. Hệ thống không xếp vượt: ba trăm đơn đó vào hàng chờ, điều phối giữ, hạn là đầu ca kế. Tỷ lệ giữ chỗ quyết định ai phải chờ; với mức không phẩy hai lăm thì khoảng một trăm tám mươi đơn mới và một trăm hai mươi đơn hẹn lại. Không phải sửa code: quản lý giảm số shipper trên màn hình. Kịch bản đổi số shipper trong "Kịch bản mẫu" chứng minh điều này.

**Ví dụ 2. "Nếu 90% khách hẹn lại chọn ca Tối thay vì 70%?"**

> Ngày cao điểm, ca Tối thiếu khoảng bảy mươi bảy chỗ, dù đủ shipper. Các đơn đó vào hàng chờ và hệ thống nhớ khung giờ khách muốn. Khi có chỗ, chúng được ưu tiên xếp lại vào ca Tối. Quản lý có thể nâng tỷ lệ giữ chỗ trên màn hình. Nếu tình trạng kéo dài thì cân nhắc mở thêm một khung tối muộn.

**Ví dụ 3. "Nếu ngân sách giao lại chỉ còn 18.000 đồng?"**

> Mỗi đơn chỉ còn một vé giao lại. Lượt giao lại giảm, nhưng đơn phải hoàn tăng lên khoảng hai trăm mười lăm đơn mỗi ngày, ảnh hưởng tới quan hệ với shop. Vẫn không phải sửa code: đổi ngân sách trên màn hình là chạy. Kịch bản đổi ngân sách cho thấy đơn hết vé sớm hơn một lần, và ngoại lệ chỉ được duyệt một lần.

## Phụ lục C · Khi bị cắt ngang hoặc hết giờ

- **Còn khoảng một phút:** nói câu chốt slide đang dở, nhảy sang slide 27 (bốn con số), rồi slide 31 (kết luận).
- **Thầy hỏi giữa chừng:** trả lời ngắn trong hai câu, rồi nói "em xin phép quay lại slide …". Nếu câu hỏi thuộc phần của bạn kia thì mời bạn trả lời.
- **Không biết câu trả lời:** "Phần này nhóm em chưa tính tới. Em nghĩ hướng xử lý là …, và nhóm sẽ bổ sung vào phần hạn chế." Không bịa số liệu.
- **Demo không chạy được:** mở slide 26 và nói theo ảnh chụp màn hình. Các bước demo chéo laptop và điện thoại ở `docs/defense-QA.md`, mục 1.1.
