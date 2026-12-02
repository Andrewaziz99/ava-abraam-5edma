# 5edma — Design Spec (v1.0, 2026-11-30)

Status: **awaiting Andrew design approval** 🔒 · Inputs: `docs/02-requirements/srs.md` v1.0, `user-stories.md`, `docs/glossary.md`
Build target: Next.js + Tailwind CSS + shadcn/ui-style components · Mobile-first (360 px) · Arabic default (RTL) + English (LTR)

---

## ملخص التصميم (للاعتماد)

<div dir="rtl">

**«خدمة»: تصميم بسيط وسريع التنفيذ، 6 شاشات فقط:**

1. **الدخول / إنشاء حساب:** بريد إلكتروني وكلمة مرور، مع زر لتبديل اللغة.
2. **فصولي:** قائمة الفصول الخاصة بك وزر «إنشاء فصل».
3. **صفحة الفصل:** فيها تبويبان، «المخدومين» و«الفئات» (إضافة وتعديل وحذف)، وزرّان كبيران: «تسجيل الحضور» و«لوحة المتابعة».
4. **تسجيل الحضور:** تختار الفئة والتاريخ، ثم تضغط على كل اسم ليتحول من «غائب» إلى «حاضر»، وبعدها «حفظ». الوصول إليها من فصولي يتم بضغطتين.
5. **لوحة المتابعة:** تصفية بالفترة والفئة، وجدول فيه عدد مرات الحضور والغياب ونسبة الحضور لكل مخدوم.
6. **نسخة الطباعة / PDF:** صفحة A4 نظيفة فيها اسم الفصل والفئة والفترة وتاريخ الطباعة والجدول.

**الشكل:** لون أساسي واحد (نيلي)، والأخضر للحاضر والأحمر للغائب، ويُكتب بجانب اللون نص وأيقونة دائمًا. الخط **Cairo** من Google ويناسب العربية والإنجليزية. الأزرار كبيرة ومناسبة للموبايل، والألوان مطابقة لمعيار التباين AA.

**المطلوب منك:** اعتماد الشاشات والألوان، والرد على 3 نقاط صغيرة في القسم 9.

</div>

---

## 1. Screen inventory

| SCR | Screen | Route (suggested) | US | States |
|-----|--------|-------------------|----|--------|
| SCR-001 | Login / Sign-up (one screen, two modes) | `/login`, `/signup` | US-001, US-002, US-014 | idle, submitting, field errors, auth error, network error |
| SCR-002 | My classes (+ Create class dialog) | `/classes` | US-003, US-004, US-005 | loading, empty, list, load error, dialog errors |
| SCR-003 | Class detail: tabs Members / Categories | `/class?c=<id>` | US-006, US-007, US-008, US-009 | loading, empty (per tab), list, inline errors, rename dialog, delete confirm, not-found/denied |
| SCR-004 | Take attendance | `/class/attendance?c=<id>` | US-010, US-011 | loading, no members / no categories, new session, saved session (edit), saving, saved, save error |
| SCR-005 | Dashboard | `/class/dashboard?c=<id>` | US-012, US-013 | loading, results, empty (no sessions), invalid range |
| SCR-006 | Dashboard print view / PDF | same route, `@media print` | US-013 | single state (current filter) |

Global (all screens): **App header** with app name, language switch (US-014) and Log out (US-003, logged-in only).
Protected routes redirect to `/login` when logged out (US-002). A class the user does not own shows the "Class not found" state (US-005), the same as a deleted or unknown id, so the page does not reveal whether the class exists.

## 2. User flow

```mermaid
flowchart TD
  A([Open app]) --> B{Logged in?}
  B -- no --> L[SCR-001 Login]
  L <--> S[SCR-001 Sign-up]
  L -- ok --> C
  S -- ok --> C
  L -- error --> L
  B -- yes --> C[SCR-002 My classes]
  C -- empty --> CN[Create class dialog]
  C -- Create class --> CN
  CN -- created --> D
  C -- tap class --> D[SCR-003 Class detail]
  D -- tab --> DM[Members: add / rename / delete]
  D -- tab --> DC[Categories: add / rename / delete]
  D -- Take attendance --> T[SCR-004 Attendance]
  T -- no members / no categories --> D
  T -- pick category + date --> TL{Session exists?}
  TL -- yes --> TE[Load saved marks]
  TL -- no --> TN[All Absent]
  TE --> TS[Toggle + Save]
  TN --> TS
  TS -- ok --> TOK[Toast Saved, stay]
  TS -- fail --> TERR[Error toast, marks kept]
  D -- Dashboard --> R[SCR-005 Dashboard]
  R -- Export PDF --> P[SCR-006 Print dialog / Save as PDF]
  C & D & T & R -- Log out --> L
```

Tap count to the core action: My classes → class → **Take attendance** = 2 taps.

## 3. Wireframes (top → bottom, mobile 360 px; desktop = same, centred `max-w-2xl`, dashboard `max-w-3xl`)

### App header (all screens)
```
┌──────────────────────────────────────┐
│ خدمة                [English] [⎋ خروج]│  sticky, h-14, border-b
└──────────────────────────────────────┘
```
- Start: app name (link to `/classes`). End: language button (shows the *other* language's name), Log out (ghost button, icon + text; text hidden below `sm`, `aria-label` kept).
- Auth screens: no Log out.

### SCR-001 Login / Sign-up
```
  خدمة
  تابع حضور فصلك ببساطة.
 ┌ Card ─────────────────────────┐
 │ تسجيل الدخول                   │
 │ [ Auth error Alert (if any) ]  │
 │ البريد الإلكتروني               │
 │ [____________________] (ltr)   │
 │ كلمة المرور                     │
 │ [____________________] (ltr)   │
 │ [      تسجيل الدخول      ]     │ primary, full width
 │ ليس لديك حساب؟ أنشئ حسابًا       │ link → sign-up mode
 └───────────────────────────────┘
```
- Sign-up: same card, title "Create account", password helper "At least 8 characters", link back to login.
- Validate on blur + on submit; errors under the field (red text + icon, `aria-describedby`). Login failure = one Alert above the fields, never says which field was wrong.
- Submitting: button disabled + spinner. Network error: Alert, fields keep their values.
- `input type=email autocomplete=email`, `type=password autocomplete=current-password / new-password`.

### SCR-002 My classes
```
 فصولي                    [+ إنشاء فصل]
 ┌──────────────────────────────┐
 │ أسرة مارمرقس                ‹ │  Card row, h-14, whole row tappable
 ├──────────────────────────────┤
 │ أسرة الأنبا أنطونيوس          ‹ │
 └──────────────────────────────┘
```
- Sorted by name (locale-aware). Long names truncate with an ellipsis, with the full name in `title`.
- **Empty:** centred icon + "You have no classes yet." + helper + primary "Create class".
- **Loading:** 3 skeleton rows. **Error:** Alert + "Retry".
- **Create class dialog:** field "Class name" (max 60, counter shown at ≥50), Create / Cancel. On success the dialog closes and the app navigates to SCR-003.

### SCR-003 Class detail
```
 › فصولي                                 back link (mirrors)
 أسرة مارمرقس                             h1, truncate
 [ ✓ تسجيل الحضور ]  [ لوحة المتابعة ]    primary + outline, h-12, 2 cols
 ┌ Tabs ──────────────────────────┐
 │ المخدومين (12) │ الفئات (3)      │
 └────────────────────────────────┘
 اسم المخدوم
 [______________________] [إضافة]        inline add form, Enter submits
 ┌──────────────────────────────┐
 │ مينا عادل              [✎] [🗑] │  row h-14; icon buttons 44×44
 │ Peter Samy             [✎] [🗑] │  names use dir="auto"
 └──────────────────────────────┘
```
- Members tab: sorted alphabetically. Duplicate names are allowed. Max 80 characters.
- Categories tab: same layout. Label "Category name", placeholder "e.g. Liturgy". Max 40. Duplicate check is trimmed and case-insensitive and shows an inline error.
- After a successful add the input clears and keeps focus, so the servant can type the next name right away.
- **Rename:** Dialog with the prefilled field, Save / Cancel, same validation.
- **Delete:** AlertDialog with the cascade warning (copy in §4). The destructive button is red. Focus starts on Cancel.
- **Empty per tab:** text + pointer to the add field. **Loading:** skeleton. **Not found / not owner:** "Class not found" + link to My classes.
- Selected tab kept in the URL (`?tab=categories`) so the attendance empty-state links land on the right tab.

### SCR-004 Take attendance (primary mobile flow)
```
 › أسرة مارمرقس
 تسجيل الحضور
 التاريخ [ 30/11/2026 ]
 ┌──────────────────────────────┐
 │ مينا عادل                     │
 │ [✓ القداس] [○ الاجتماع] [✓ …] │  chips wrap under the name
 │ Peter Samy                    │
 │ [○ القداس] [○ الاجتماع] …     │
 └──────────────────────────────┘
 ┌ sticky bottom bar ────────────┐
 │ عدد علامات الحضور: 12  [ حفظ ] │
 └───────────────────────────────┘
```
- CR-005 (replaces the CR-002 category selector): there is no category control at the top, only the date. Each member row shows the name, with one toggle chip per class category beneath it (checkbox with a visible check icon + category name, min-h 44 px, wrapping, categories locale-sorted). Checked = attended that category, unchecked = absent. Accessible name: "<member> — <category>".
- Date: native `<input type=date max=today>` (Africa/Cairo). Changing it loads the saved sessions of ALL categories for that date and prefills the grid; a category without a saved session is all unchecked, members added later are unchecked. If there are unsaved changes, confirm first ("Discard unsaved changes?").
- Save writes, in one atomic batch, a session per category that has at least one check or already has a saved session; others are not written. Save is disabled while loading/saving or when there is nothing to save.
- **Saving:** button disabled + spinner. **Saved:** toast "Saved"; the screen stays put. **Error:** red toast, marks kept, Save enabled again.
- **No members / no categories:** the list is replaced by an Alert with a link to SCR-003 on the right tab.
- **Loading:** skeleton rows. The bottom bar respects `env(safe-area-inset-bottom)`, and the list gets bottom padding so the last row is not hidden behind the bar.

### SCR-005 Dashboard
```
 › أسرة مارمرقس
 لوحة المتابعة                       [⤓ تصدير PDF]
 من [01/11/2026]  إلى [30/11/2026]  الفئة [كل الفئات ▾]
 (error under "To" if From > To)
 عدد الجلسات: 4
 ┌──────────────────────────────────────┐
 │ الاسم        │ حضور │ غياب │ النسبة   │  Table, numeric cols text-end
 │ مينا عادل     │  3   │  1   │  75%    │
 │ Peter Samy   │  0   │  0   │   –     │
 └──────────────────────────────────────┘
```
- Defaults: 1st of current month → today, "All categories". Results apply on change (no Apply button). An invalid range shows the error and keeps the previous results.
- Rows sorted by name. Numbers use `tabular-nums`. Name column truncates. The table container is `overflow-x-auto` as a fallback.
- **Empty:** message in place of the table. Export PDF is disabled, with helper text "Nothing to export".
- **Loading:** skeleton table (keep filters interactive).
- Export PDF: set `document.title` to `5edma-<class>-<from>-<to>` (used as the PDF file name), then `window.print()`.

### SCR-006 Print / PDF view (same DOM, `@media print`)
```
 ┌ A4 portrait, margins 15 mm ──────────────────┐
 │ خدمة — تقرير الحضور                           │ 16pt bold
 │ الفصل: أسرة مارمرقس   الفئة: كل الفئات          │ 11pt
 │ الفترة: 01/11/2026 – 30/11/2026               │
 │ تاريخ الطباعة: 30/11/2026   عدد الجلسات: 4     │
 │ ─────────────────────────────────────────── │
 │ الاسم            │ حضور │ غياب │ نسبة الحضور   │ thead repeats each page
 │ …                                            │
 └──────────────────────────────────────────────┘
```
- Hidden: header, back link, filters, buttons (`print:hidden`). Shown: report header block (`hidden print:block`).
- Follows the current language and direction. Black text on white, 0.5pt grey borders, no background colours.
- CSS:
```css
@page { size: A4 portrait; margin: 15mm; }
@media print {
  body { background:#fff; color:#000; font-size:11pt; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
}
```

## 4. UI copy (ar / en)

| Key | العربية | English |
|-----|---------|---------|
| app.name | خدمة | 5edma |
| app.tagline | تابع حضور فصلك ببساطة. | Track your class attendance simply. |
| lang.switch (label shown) | English | العربية |
| lang.aria | تغيير اللغة | Change language |
| auth.logout | تسجيل الخروج | Log out |
| auth.login.title / submit | تسجيل الدخول | Log in |
| auth.signup.title / submit | إنشاء حساب | Create account |
| auth.email | البريد الإلكتروني | Email |
| auth.password | كلمة المرور | Password |
| auth.password.hint | 8 أحرف على الأقل | At least 8 characters |
| auth.toSignup | ليس لديك حساب؟ أنشئ حسابًا | No account? Create one |
| auth.toLogin | لديك حساب بالفعل؟ سجّل الدخول | Already have an account? Log in |
| err.email.required | البريد الإلكتروني مطلوب | Email is required |
| err.email.invalid | أدخل بريدًا إلكترونيًا صحيحًا | Enter a valid email |
| err.password.required | كلمة المرور مطلوبة | Password is required |
| err.password.short | يجب ألا تقل كلمة المرور عن 8 أحرف | Password must be at least 8 characters |
| err.auth.invalid | البريد الإلكتروني أو كلمة المرور غير صحيحة | Incorrect email or password |
| err.auth.emailUsed | هذا البريد الإلكتروني مسجَّل بالفعل | This email is already registered |
| err.network | تعذّر الاتصال. تحقّق من الإنترنت وحاول مرة أخرى. | Connection problem. Check your internet and try again. |
| common.retry / cancel / save / add / create / delete | إعادة المحاولة / إلغاء / حفظ / إضافة / إنشاء / حذف | Retry / Cancel / Save / Add / Create / Delete |
| common.rename.aria | تعديل اسم {name} | Rename {name} |
| common.delete.aria | حذف {name} | Delete {name} |
| err.name.required | الاسم مطلوب | Name is required |
| err.name.max | الحد الأقصى {n} حرفًا | Maximum {n} characters |
| classes.title | فصولي | My classes |
| classes.create | إنشاء فصل | Create class |
| classes.dialog.title | فصل جديد | New class |
| classes.name / placeholder | اسم الفصل / مثال: أسرة مارمرقس | Class name / e.g. St. Mark family |
| classes.empty.title | لا توجد فصول بعد. | You have no classes yet. |
| classes.empty.body | أنشئ أول فصل لتبدأ في تسجيل الحضور. | Create your first class to start taking attendance. |
| classes.loadError | تعذّر تحميل الفصول. | Couldn't load your classes. |
| class.notFound | الفصل غير موجود. | Class not found. |
| class.back | فصولي | My classes |
| class.takeAttendance | تسجيل الحضور | Take attendance |
| class.dashboard | لوحة المتابعة | Dashboard |
| tabs.members / categories | المخدومين / الفئات | Members / Categories |
| members.name | اسم المخدوم | Member name |
| members.empty | لا يوجد مخدومين بعد. أضف أول اسم بالأعلى. | No members yet. Add the first name above. |
| members.rename.title | تعديل اسم المخدوم | Rename member |
| members.delete.title | حذف «{name}»؟ | Delete "{name}"? |
| members.delete.body | سيتم حذف سجلات حضوره أيضًا، ولا يمكن التراجع عن ذلك. | Their attendance records will also be deleted. This can't be undone. |
| categories.name / placeholder | اسم الفئة / مثال: القداس | Category name / e.g. Liturgy |
| categories.empty | لا توجد فئات بعد. أضف فئة مثل: القداس أو التسبحة. | No categories yet. Add one, e.g. Liturgy or Tasbeha. |
| categories.duplicate | هذه الفئة موجودة بالفعل | Category already exists |
| categories.rename.title | تعديل اسم الفئة | Rename category |
| categories.delete.title | حذف فئة «{name}»؟ | Delete category "{name}"? |
| categories.delete.body | سيتم حذف كل الحضور المسجَّل في هذه الفئة، ولا يمكن التراجع عن ذلك. | All attendance recorded in this category will also be deleted. This can't be undone. |
| att.title | تسجيل الحضور | Take attendance |
| att.category / date | الفئة / التاريخ | Category / Date |
| att.new | جلسة جديدة | New session |
| att.saved | جلسة محفوظة — يمكنك التعديل | Saved session — you can edit |
| att.present / absent | حاضر / غائب | Present / Absent |
| att.counter | حاضر {p} من {n} | Present {p} of {n} |
| att.saving | جارٍ الحفظ… | Saving… |
| att.saveOk | تم الحفظ | Saved |
| att.saveErr | لم يتم الحفظ. تحقّق من الاتصال وحاول مرة أخرى، اختياراتك ما زالت موجودة. | Not saved. Check your connection and try again. Your marks are kept. |
| att.noMembers / link | لا يوجد مخدومين في هذا الفصل بعد. / إضافة مخدومين | This class has no members yet. / Add members |
| att.noCategories / link | أضف فئة أولًا (مثل: القداس). / إضافة فئات | Add a category first (e.g. Liturgy). / Add categories |
| att.discard.title | تجاهل التغييرات غير المحفوظة؟ | Discard unsaved changes? |
| att.discard.ok / keep | تجاهل / متابعة التعديل | Discard / Keep editing |
| dash.title | لوحة المتابعة | Dashboard |
| dash.from / to | من / إلى | From / To |
| dash.allCategories | كل الفئات | All categories |
| dash.rangeError | يجب أن يكون تاريخ «من» قبل تاريخ «إلى» أو في نفس اليوم | "From" must be on or before "To" |
| dash.sessions | عدد الجلسات: {n} | Sessions: {n} |
| dash.col.name / present / absent / pct | الاسم / حضور / غياب / نسبة الحضور | Name / Present / Absent / Attendance % |
| dash.empty | لا يوجد حضور مسجَّل في هذه الفترة وهذه الفئة. | No attendance saved for this period and category. |
| dash.export | تصدير PDF | Export PDF |
| dash.exportDisabled | لا توجد بيانات للتصدير | Nothing to export |
| print.title | خدمة — تقرير الحضور | 5edma — Attendance report |
| print.class / category / period / printedOn | الفصل / الفئة / الفترة / تاريخ الطباعة | Class / Category / Period / Printed on |

## 5. Design tokens

Define as CSS variables in `globals.css` and map them in the Tailwind theme (`bg-primary`, `text-muted-foreground`, …, shadcn naming).

| Token | Hex | Use | Contrast |
|-------|-----|-----|----------|
| `--primary` | `#4338CA` (indigo-700) | primary buttons, links, active tab | white on it ≈ 7.9:1 ✓ |
| `--primary-hover` | `#3730A3` | hover/pressed | ✓ |
| `--ring` | `#6366F1` | focus ring 2 px + 2 px offset | ≥ 3:1 on white ✓ |
| `--foreground` | `#0F172A` (slate-900) | body text | 17.9:1 ✓ |
| `--muted-foreground` | `#475569` (slate-600) | helper/meta text | 7.6:1 ✓ |
| `--background` | `#F8FAFC` (slate-50) | page | – |
| `--card` | `#FFFFFF` | cards, header, dialogs | – |
| `--border` | `#E2E8F0` (slate-200) | dividers, cards (decorative) | – |
| `--input` | `#64748B` (slate-500) | input/select borders | 4.8:1 ✓ (≥ 3:1 UI) |
| `--success` | `#15803D` (green-700) | Present (solid, white text) | white on it ≈ 5.0:1 ✓ |
| `--danger` | `#B91C1C` (red-700) | Absent (text/border on `#FEF2F2`), destructive buttons, errors | ≈ 6.5:1 on white, ≈ 6.0:1 on red-50 ✓ |
| `--danger-soft` | `#FEF2F2` (red-50) | Absent toggle bg | – |

Present/Absent always pairs colour with **icon (✓ / ✕) + word**, so the meaning never depends on colour alone.

- **Font:** **Cairo** (Google, variable; covers Arabic + Latin + Western digits) via `next/font/google`, `subsets: ['arabic','latin']`, weights 400/600/700. One font for both languages keeps it simple.
- **Type scale (px size / line-height):** `text-sm` 14/22 (meta only) · `text-base` 16/26 (body, inputs — 16 px stops iOS zoom) · `text-lg` 18/28 (row names, section titles) · `text-2xl` 24/34 bold (page title). Line-height ~1.6 so Arabic diacritics fit.
- **Spacing:** Tailwind 4 px scale. Page padding `px-4`. Section gap `gap-6`. Inside cards `p-4`. Row height `min-h-14` (56 px).
- **Sizing:** buttons/inputs `h-11` (44 px) minimum. Main actions on SCR-003/004 `h-12`. Icon buttons `size-11`.
- **Radius:** `rounded-lg` (8 px) for buttons and inputs, `rounded-xl` (12 px) for cards and dialogs, `rounded-full` for badges.
- **Elevation:** flat. Cards use `border` only. Dialogs `shadow-lg`. Sticky bars `shadow` + `border-t`.
- **Icons:** lucide-react, 20 px, `stroke-2`.

**Component set (shadcn/ui):** Button (default, outline, ghost, destructive), Input, Label, native Select (styled), Card, Tabs, Dialog, AlertDialog, Table, Badge, Alert, Skeleton, Toast (sonner). Nothing else.

## 6. RTL / LTR rules

- `<html lang="ar" dir="rtl">` or `lang="en" dir="ltr"`, rendered on the server from the saved locale (cookie) so the page does not flip after load. Default `ar`.
- **Logical utilities only:** `ms-/me-`, `ps-/pe-`, `start-/end-`, `text-start/end`, `border-s/e`, `rounded-s/e`. Never `ml/mr/pl/pr/left/right/text-left/right`. Reviewers can grep for these.
- **Mirror:** layout order, back chevron, Log out icon, any arrow (`rtl:-scale-x-100`), table column order (Name at the start).
- **Never mirror:** ✓/✕ icons, the download icon, numbers, dates, percentages, the app name text.
- **Email / password inputs:** `dir="ltr"` in both languages.
- **User-entered names** (classes, members, categories): render with `dir="auto"` (or `<bdi>`) so English names inside the Arabic UI, and the reverse, display correctly. Truncate with `truncate` + `title`.
- **Numbers & dates:** Western digits everywhere. Use `Intl.NumberFormat(locale + '-u-nu-latn')`. Dates as `DD/MM/YYYY` (Africa/Cairo). Wrap dates and percentages in `<bdi dir="ltr">` so `01/12/2026` and `75%` never reorder.
- Toasts: bottom-center. Dialog close button: top-end.

## 7. Accessibility basics

- Text contrast ≥ 4.5:1 and UI boundaries ≥ 3:1 (checked in §5). Disabled controls at 50% opacity are exempt.
- Touch targets ≥ 44×44 px. Attendance rows are 56 px tall.
- Every field has a visible `<Label>`. Errors use `aria-invalid` + `aria-describedby`. On submit, focus moves to the first invalid field.
- Keyboard: all controls are reachable, with a visible `--ring` focus. Dialogs trap focus and close on Esc. The attendance toggle works with Space/Enter.
- Toasts use `role="status"` (save success) or `role="alert"` (errors). Page `<title>` changes per screen. One `h1` per page.
- Respect `prefers-reduced-motion` (only motion: dialog fade, toast slide, 150–200 ms ease-out).
- Mobile-first: everything works at 360 px. The only horizontal scroll allowed is inside the dashboard table container.

## 8. Handoff notes (developer)

- All strings live in `messages/ar.json` and `messages/en.json` with the keys from §4 (no hard-coded text).
- Loading = Skeleton. Empty = icon + one sentence + one action. Error = Alert/Toast + Retry. Use this same pattern on every screen.
- No analytics (out of scope).

## 9. For Andrew to confirm (non-blocking, defaults applied)

1. **Primary colour** indigo `#4338CA`. Change it now if you prefer another colour; any change is one token.
2. **Date picker format:** the native date picker shows dates in the phone or browser's own format. Everything the app itself writes (badge, dashboard, PDF) uses DD/MM/YYYY. *Default: accept.* A custom picker that always shows DD/MM/YYYY costs about 3–4 h extra.
3. **"Discard unsaved changes?" confirmation** when switching category/date on the attendance screen. This is a UX safeguard, not a feature, and takes about 20 min. *Default: include.*
