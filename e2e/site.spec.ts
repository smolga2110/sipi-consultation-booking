import { expect, test, type Page } from "@playwright/test";

const password = "Consultation-demo-2026";
async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Электронная почта").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти в кабинет" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Выйти" })).toBeVisible();
}

test("F03, F12, N08 расписание, фильтр и справка на узком экране", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Преподаватель").selectOption({ label: "Мария Соколова" });
  await page.getByRole("button", { name: "Показать" }).click();
  await expect(page.getByText("Подготовка к защите проекта")).toBeVisible();
  await expect(page.getByText("Разбор практических задач")).toHaveCount(0);
  expect(await page.locator("html").evaluate((root) => root.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("navigation").getByRole("link", { name: "Справка" }).click();
  for (const role of ["Студенту", "Преподавателю", "Координатору"]) await expect(page.getByRole("heading", { name: role })).toBeVisible();
});

test("F01, F02, N03 новый пользователь получает только роль студента", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Создать аккаунт студента" }).click();
  await page.getByLabel("Имя").fill("Тестовый студент");
  await page.getByLabel("Электронная почта").fill(`test-${Date.now()}@example.test`);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page.getByRole("link", { name: "Мои записи" })).toBeVisible();
  await page.goto("/manage");
  await expect(page).toHaveURL(/\/appointments$/);
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page.getByRole("link", { name: "Войти", exact: true })).toBeVisible();
  await page.goto("/appointments");
  await expect(page).toHaveURL(/\/login$/);
});

test("F04, F05, F06 запись и отмена студентом", async ({ page }) => {
  await login(page, "student@example.test");
  const interval = page.getByRole("article").filter({ hasText: "Подготовка к защите проекта" });
  await interval.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Вы записаны на консультацию" })).toBeVisible();
  await page.getByRole("article").filter({ hasText: "Подготовка к защите проекта" }).getByRole("button", { name: "Отменить запись" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Запись отменена" })).toBeVisible();
});

test("F08, F11 преподаватель видит свои интервалы, координатор видит кафедру", async ({ page }) => {
  await login(page, "teacher@example.test");
  await page.getByRole("link", { name: "Управление" }).click();
  await expect(page.getByText("Подготовка к защите проекта")).toBeVisible();
  await expect(page.getByText("Разбор практических задач")).toHaveCount(0);
  await page.getByRole("button", { name: "Выйти" }).click();
  await login(page, "coordinator@example.test");
  await page.getByRole("link", { name: "Управление" }).click();
  await expect(page.getByRole("heading", { name: "Расписание кафедры" })).toBeVisible();
  await expect(page.getByText("Разбор практических задач")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Доступ преподавателей" })).toBeVisible();
});

test("F06–F09, N09 публикация, имя записавшегося и причина отмены", async ({ page, browser }) => {
  const day = new Date(Date.now() + (7 + Math.floor(Math.random() * 400)) * 86400_000).toISOString().slice(0, 10);
  const topic = "Консультация для E05 " + Date.now();
  await login(page, "teacher@example.test");
  await page.goto("/manage");
  await page.getByLabel("Начало").fill(day + "T11:00");
  await page.getByLabel("Окончание").fill(day + "T11:10");
  await page.getByLabel("Тема", { exact: true }).fill(topic);
  await page.getByLabel("Место", { exact: true }).fill("А-305");
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("alert").first()).toContainText("от 15 до 120");
  await page.getByLabel("Начало").fill(day + "T11:00");
  await page.getByLabel("Окончание").fill(day + "T11:30");
  await page.getByLabel("Тема", { exact: true }).fill(topic);
  await page.getByLabel("Место", { exact: true }).fill("А-305");
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("status").first()).toContainText("Интервал опубликован");
  const studentContext = await browser.newContext();
  try {
    const student = await studentContext.newPage();
    await login(student, "student2@example.test");
    await student.getByRole("article").filter({ hasText: topic }).getByRole("button", { name: "Записаться" }).click();
    await expect(student.getByRole("status").first()).toContainText("Вы записаны");
    await page.reload();
    const interval = page.getByRole("article").filter({ hasText: topic });
    await expect(interval).toContainText("Илья Волков");
    await interval.getByLabel("Причина отмены").fill("Перенос занятия");
    await interval.getByRole("button", { name: "Отменить консультацию" }).click();
    await expect(page.getByRole("status").first()).toContainText("Консультация отменена");
    await student.reload();
    await expect(student.getByRole("article").filter({ hasText: topic })).toContainText("Причина отмены: Перенос занятия");
  } finally {
    await studentContext.close();
  }
});

test("F10, F11 назначение и отзыв роли с журналом, отмена от кафедры", async ({ page, browser }) => {
  const context = await browser.newContext();
  const name = "Проверка роли " + Date.now();
  try {
    const visitor = await context.newPage();
    await visitor.goto("/login");
    await visitor.getByRole("button", { name: "Создать аккаунт студента" }).click();
    await visitor.getByLabel("Имя").fill(name);
    await visitor.getByLabel("Электронная почта").fill(`role-${Date.now()}@example.test`);
    await visitor.getByLabel("Пароль").fill(password);
    await visitor.getByRole("button", { name: "Зарегистрироваться" }).click();
    await expect(visitor.getByRole("link", { name: "Мои записи" })).toBeVisible();
    await login(page, "coordinator@example.test");
    await page.goto("/manage");
    const profile = page.getByRole("article").filter({ hasText: name });
    await profile.getByRole("button", { name: "Выдать доступ" }).click();
    await expect(profile.getByRole("button", { name: "Отозвать доступ" })).toBeVisible();
    await visitor.reload();
    await visitor.getByRole("link", { name: "Управление" }).click();
    const day = new Date(Date.now() + 9 * 86400_000).toISOString().slice(0, 10);
    const topic = "Интервал координатора " + Date.now();
    await visitor.getByLabel("Начало").fill(day + "T14:00");
    await visitor.getByLabel("Окончание").fill(day + "T14:30");
    await visitor.getByLabel("Тема", { exact: true }).fill(topic);
    await visitor.getByLabel("Место", { exact: true }).fill("Б-218");
    await visitor.getByRole("button", { name: "Опубликовать" }).click();
    await expect(visitor.getByRole("status").first()).toContainText("Интервал опубликован");
    await page.reload();
    const interval = page.getByRole("article").filter({ hasText: topic });
    await interval.getByLabel("Причина отмены").fill("Кафедра изменила расписание");
    await interval.getByRole("button", { name: "Отменить консультацию" }).click();
    await expect(interval).toContainText("Кафедра изменила расписание");
    await profile.getByRole("button", { name: "Отозвать доступ" }).click();
    await expect(profile.getByRole("button", { name: "Выдать доступ" })).toBeVisible();
    const journal = page.getByRole("listitem").filter({ hasText: name });
    await expect(journal).toHaveCount(2);
  } finally {
    await context.close();
  }
});
