import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const usuario = {
  nombre: "Carlos",
  apellido: "Perez",
  email: "pid01@example.com",
  password: "Prueba123",
};

// Respuesta HTTP simulada
async function responder(route, status, body) {
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
    body: JSON.stringify(body),
  });
}

// Simulación de los endpoints del backend
test.beforeEach(async ({ page }) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (request.method() === "OPTIONS") {
      return responder(route, 200, {});
    }

    // Stub de registro
    if (path === "/usuarios/register" && request.method() === "POST") {
      const datos = request.postDataJSON();

      if (datos.email === "duplicado@example.com") {
        return responder(route, 400, {
          message: "El correo ya está registrado",
        });
      }

      return responder(route, 200, {
        message: "Usuario registrado correctamente",
      });
    }

    // Stub de inicio de sesión
    if (path === "/usuarios/login" && request.method() === "POST") {
      const datos = request.postDataJSON();

      if (
        datos.email === usuario.email &&
        datos.password === usuario.password
      ) {
        return responder(route, 200, {
          token: "token-simulado-pid01",
          email: usuario.email,
          rol: "usuario",
        });
      }

      return responder(route, 400, {
        message: "Credenciales incorrectas",
      });
    }

    // Stub auxiliar del perfil
    if (path === "/usuarios/perfil") {
      return responder(route, 200, {
        name: "Carlos Perez",
        email: usuario.email,
        rol: "usuario",
        telefono: null,
        birthDate: null,
        photoUrl: null,
      });
    }

    // Stub auxiliar de validación del rol
    if (path === "/usuarios/validar-rol") {
      return responder(route, 200, {
        rol: "usuario",
      });
    }

    // Impedir solicitudes reales al backend
    return responder(route, 404, {
      message: "Endpoint no simulado",
    });
  });
});

// Función auxiliar para diligenciar el registro
async function llenarRegistro(page, email, password) {
  await page.locator('[name="nombre"]').fill(usuario.nombre);
  await page.locator('[name="apellido"]').fill(usuario.apellido);
  await page.locator('[name="email"]').fill(email);
  await page.locator('[name="password"]').fill(password);
}

// PID-01.1 - Registro válido
test("PID-01.1 - Registro valido", async ({ page }, testInfo) => {
  await page.goto("/register");

  await llenarRegistro(page, usuario.email, usuario.password);

  const respuesta = page.waitForResponse(
    (r) =>
      r.url().endsWith("/usuarios/register") && r.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(200);

  expect(response.request().postDataJSON()).toEqual(usuario);

  await expect(
    page.getByText("Usuario registrado correctamente", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("registro-exitoso.png"),
  });

  await expect(page).toHaveURL(/\/login$/, {
    timeout: 10000,
  });
});

// PID-01.2 - Correo duplicado
test("PID-01.2 - Correo duplicado", async ({ page }, testInfo) => {
  await page.goto("/register");

  await llenarRegistro(page, "duplicado@example.com", usuario.password);

  const respuesta = page.waitForResponse(
    (r) =>
      r.url().endsWith("/usuarios/register") && r.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  expect((await respuesta).status()).toBe(400);

  await expect(
    page.getByText("El correo ya está registrado", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/register$/);

  await page.screenshot({
    path: testInfo.outputPath("correo-duplicado.png"),
  });
});

// PID-01.3 - Contraseña demasiado corta
test("PID-01.3 - Contrasena corta", async ({ page }, testInfo) => {
  await page.goto("/register");

  let solicitudes = 0;

  page.on("request", (request) => {
    if (
      request.url().endsWith("/usuarios/register") &&
      request.method() === "POST"
    ) {
      solicitudes++;
    }
  });

  await llenarRegistro(page, usuario.email, "123");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  await expect(
    page.getByText("Mínimo 6 caracteres", {
      exact: true,
    }),
  ).toBeVisible();

  expect(solicitudes).toBe(0);

  await page.screenshot({
    path: testInfo.outputPath("contrasena-corta.png"),
  });
});

// PID-01.4 - Inicio de sesión válido
test("PID-01.4 - Login valido", async ({ page }, testInfo) => {
  await page.goto("/login");

  await page.locator('[name="email"]').fill(usuario.email);
  await page.locator('[name="password"]').fill(usuario.password);

  const respuesta = page.waitForResponse(
    (r) =>
      r.url().endsWith("/usuarios/login") && r.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(200);

  expect(response.request().postDataJSON()).toEqual({
    email: usuario.email,
    password: usuario.password,
  });

  await expect(page).toHaveURL(/\/UserProfile$/);

  const sesion = await page.evaluate(() => ({
    token: localStorage.getItem("token"),
    email: localStorage.getItem("email"),
    rol: localStorage.getItem("rol"),
  }));

  expect(sesion.token).toBe("token-simulado-pid01");
  expect(sesion.email).toBe(usuario.email);
  expect(sesion.rol).toBe("usuario");

  await page.screenshot({
    path: testInfo.outputPath("login-exitoso.png"),
  });
});

// PID-01.5 - Credenciales incorrectas
test("PID-01.5 - Credenciales incorrectas", async ({ page }, testInfo) => {
  await page.goto("/login");

  await page.locator('[name="email"]').fill(usuario.email);
  await page.locator('[name="password"]').fill("Incorrecta123");

  const respuesta = page.waitForResponse(
    (r) =>
      r.url().endsWith("/usuarios/login") && r.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  expect((await respuesta).status()).toBe(400);

  await expect(
    page.getByText("Credenciales incorrectas", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/login$/);

  const token = await page.evaluate(() => localStorage.getItem("token"));

  expect(token).toBeNull();

  await page.screenshot({
    path: testInfo.outputPath("credenciales-incorrectas.png"),
  });
});

// PID-01.6 - Campos vacíos
test("PID-01.6 - Campos vacios", async ({ page }, testInfo) => {
  await page.goto("/login");

  let solicitudes = 0;

  page.on("request", (request) => {
    if (
      request.url().endsWith("/usuarios/login") &&
      request.method() === "POST"
    ) {
      solicitudes++;
    }
  });

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  await expect(
    page.getByText("Todos los campos son obligatorios", {
      exact: true,
    }),
  ).toBeVisible();

  expect(solicitudes).toBe(0);

  await page.screenshot({
    path: testInfo.outputPath("campos-vacios.png"),
  });
});
