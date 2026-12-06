# 5edma v0.1 — ملاحظات الإصدار / Release notes

Status: DRAFT. Not released. Nothing has been run or deployed; the QA gate is pending (see `release-checklist-v0.1.md`).

---

## العربية

### ما هو 5edma؟
تطبيق بسيط لخدّام الفصول، يساعدكم على تسجيل حضور المخدومين ومتابعتهم.

### ما الذي يقدّمه الإصدار 0.1؟
- **تسجيل الدخول:** إنشاء حساب بالبريد الإلكتروني وكلمة المرور، ثم الدخول والخروج.
- **الفصول:** أنشئ فصلاً أو أكثر. كل خادم يرى فصوله فقط، ولا يرى فصول غيره.
- **المخدومون:** إضافة الأسماء وتعديلها وحذفها.
- **الفئات:** مثل «القداس» و«الاجتماع» و«الافتقاد». أضف الفئات وعدّلها واحذفها حسب حاجة الفصل.
- **جدول الحضور:** اختر التاريخ، فتظهر أسماء المخدومين وبجوار كل اسم خانة لكل فئة. ضع علامة لمن حضر ثم احفظ. يمكنك تعديل اليوم نفسه لاحقًا.
- **لوحة المتابعة:** اختر الفترة الزمنية وفئة واحدة أو أكثر (وبدون اختيار تُحسب كل الفئات)، فترى لكل مخدوم عدد مرات الحضور والغياب والنسبة.
- **ملف PDF:** من لوحة المتابعة اضغط «تصدير PDF»، ثم اختر «حفظ بصيغة PDF» من نافذة الطباعة في المتصفح.
- **اللغتان:** العربية والإنجليزية، والعربية هي الأساس.
- **التثبيت كتطبيق:** يمكن تثبيت 5edma على الهاتف ليفتح مثل أي تطبيق.

### حدود يجب معرفتها
- **يلزم اتصال بالإنترنت للحفظ.** إذا انقطع الاتصال فلن يُحفظ الحضور. العمل دون إنترنت مخطّط للإصدار 0.2.
- **لا توجد استعادة لكلمة المرور** في هذا الإصدار. احتفظ بكلمة المرور في مكان آمن.
- **لا يمكن تغيير اسم الفصل أو حذفه** بعد إنشائه.
- **الحد الأقصى 500 مخدوم** في الجلسة الواحدة.
- حذف مخدوم أو فئة يحذف سجلات الحضور المرتبطة به، بعد رسالة تأكيد.

### طريقة التثبيت
**أندرويد (Chrome):**
1. افتح رابط التطبيق في Chrome.
2. اضغط زر «تثبيت التطبيق» الظاهر أسفل الشاشة. وإن لم يظهر، اضغط قائمة النقاط الثلاث ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».
3. أكّد التثبيت، وستجد الأيقونة في شاشتك الرئيسية.

**آيفون (Safari):**
1. افتح الرابط في Safari (وليس في متصفح آخر).
2. اضغط زر «مشاركة».
3. اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».

---

## English

### What is 5edma?
A simple app for class servants to record and follow up attendance of the people they serve.

### What v0.1 does
- **Login:** sign up with email and password, log in and log out.
- **Classes:** create one or more classes. You see only your own classes.
- **Members:** add, rename and delete names.
- **Categories:** such as Mass, Meeting, Visitation. Add, rename and delete per class.
- **Attendance grid:** pick a date; each member shows one checkbox per category. Tick who attended and save. You can edit the same day later.
- **Dashboard:** filter by date range and one or more categories (none selected = all). See present count, absent count and percentage per member.
- **PDF:** press "Export PDF" on the dashboard, then choose "Save as PDF" in the browser print dialog.
- **Arabic and English**, Arabic by default.
- **Install as an app** on your phone.

### Known limits
- **A connection is needed to save.** Attendance cannot be saved offline. Offline mode is planned for v0.2.
- **No password reset** in this version. Keep your password somewhere safe.
- **Classes cannot be renamed or deleted** after creation.
- **500-member cap per session.**
- Deleting a member or a category also deletes its attendance records, after a confirmation.

### How to install
**Android (Chrome):** open the link in Chrome, tap the "Install app" button at the bottom of the screen (or the three-dot menu, then "Install app" / "Add to Home screen"), then confirm.

**iPhone (Safari):** open the link in Safari, tap Share, choose "Add to Home Screen", then "Add".

---

Pending before release: QA run, real-device checks, Andrew's written approval. Support contact: pending (Andrew to fill in).
