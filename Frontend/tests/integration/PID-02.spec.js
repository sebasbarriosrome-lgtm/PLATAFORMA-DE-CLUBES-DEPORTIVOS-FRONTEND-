import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";
const TOKEN = "token-simulado-pid02";

const club = {
  nombre: "Club Deportivo PID02",
  ciudad: "Valledupar",
  descripcion: "Club para pruebas de integracion descendente",
  logoUrl: "https://example.com/logo.png",
  bannerUrl: "https://example.com/banner.png",
  colorPrimario: "#1477f8",
  colorSecundario: "#22c55e",
  contacto: "3001234567",
};

// Respuestas simuladas del backend
async function responder(
  route,
  status,
  body,
  contentType = "application/json",
) {
  await route.fulfill({
    status,
    contentType,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    },
    body: contentType === "application/json" ? JSON.stringify(body) : body,
  });
}

// Configurar la API simulada
test.beforeEach(async ({ page }) => {
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (request.method() === "OPTIONS") {
      return responder(route, 200, {});
    }

    // Stub de creacion de clubes
    if (path === "/clubs" && request.method() === "POST") {
      const authorization = request.headers()["authorization"];

      if (authorization !== `Bearer ${TOKEN}`) {
        return responder(route, 401, "Token inválido", "text/plain");
      }

      const datos = request.postDataJSON();

      if (datos.nombre === "Club Duplicado") {
        return responder(route, 400, {
          message: "Error al crear club",
        });
      }

      return responder(route, 200, "Club creado correctamente", "text/plain");
    }

    // Stub auxiliar del panel
    if (path === "/clubs/panel-club") {
      return responder(route, 200, {
        id: 1,
        nombre: club.nombre,
        ciudad: club.ciudad,
        descripcion: club.descripcion,
        logoUrl: club.logoUrl,
        bannerUrl: club.bannerUrl,
        colorPrimario: club.colorPrimario,
        colorSecundario: club.colorSecundario,
        contacto: club.contacto,
        rol: "admin",
        estado: "activo",
      });
    }

    if (path === "/usuarios/perfil") {
      return responder(route, 200, {
        name: "Carlos Perez",
        email: "pid02@example.com",
        rol: "usuario",
        telefono: null,
        birthDate: null,
        photoUrl: null,
      });
    }

    if (path === "/usuarios/validar-rol") {
      return responder(route, 200, {
        rol: "admin",
      });
    }

    if (request.method() === "GET") {
      return responder(route, 200, []);
    }

    // Evitar peticiones al backend real
    return responder(route, 404, {
      message: "Endpoint no simulado",
    });
  });
});

// Simular una sesion en el navegador
async function iniciarSesion(page, token = TOKEN) {
  await page.addInitScript(
    ({ token }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("email", "pid02@example.com");
      localStorage.setItem("rol", "usuario");
    },
    { token },
  );
}

// Diligenciar formulario
async function llenarFormulario(page, datos = club) {
  await page.locator('[name="nombre"]').fill(datos.nombre);
  await page.locator('[name="ciudad"]').fill(datos.ciudad);
  await page.locator('[name="contacto"]').fill(datos.contacto);
  await page.locator('[name="descripcion"]').fill(datos.descripcion);
  await page.locator('[name="urlLogo"]').fill(datos.logoUrl);
  await page.locator('[name="urlBanner"]').fill(datos.bannerUrl);
  await page.locator('[name="colorPrimario"]').fill(datos.colorPrimario);
  await page.locator('[name="colorSecundario"]').fill(datos.colorSecundario);
}

// Esperar respuesta del endpoint
function esperarRespuesta(page) {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}/clubs` &&
      response.request().method() === "POST",
  );
}

// PID-02.1 - Creacion valida
test("PID-02.1 - Creacion valida", async ({ page }, testInfo) => {
  await iniciarSesion(page);
  await page.goto("/crear-club");

  await llenarFormulario(page);

  const respuesta = esperarRespuesta(page);

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  expect((await respuesta).status()).toBe(200);

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("club-creado.png"),
  });

  await expect(page).toHaveURL(/\/panel-club$/);
});

// PID-02.2 - Campos obligatorios vacios
test("PID-02.2 - Campos vacios", async ({ page }, testInfo) => {
  await iniciarSesion(page);
  await page.goto("/crear-club");

  let solicitudes = 0;

  page.on("request", (request) => {
    if (request.url() === `${API}/clubs` && request.method() === "POST") {
      solicitudes++;
    }
  });

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  await expect(
    page.getByText("Todos los campos obligatorios", {
      exact: true,
    }),
  ).toBeVisible();

  expect(solicitudes).toBe(0);

  await page.screenshot({
    path: testInfo.outputPath("campos-obligatorios.png"),
  });
});

// PID-02.3 - Club duplicado
test("PID-02.3 - Club duplicado", async ({ page }, testInfo) => {
  await iniciarSesion(page);
  await page.goto("/crear-club");

  await llenarFormulario(page, {
    ...club,
    nombre: "Club Duplicado",
  });

  const respuesta = esperarRespuesta(page);

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  expect((await respuesta).status()).toBe(400);

  await expect(
    page.getByText("Error al crear club", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/crear-club$/);

  await page.screenshot({
    path: testInfo.outputPath("club-duplicado.png"),
  });
});

// PID-02.4 - Acceso sin autenticacion
test("PID-02.4 - Usuario sin token", async ({ page }, testInfo) => {
  await page.goto("/crear-club");

  await expect(page).toHaveURL(/\/login$/);

  await expect(
    page.getByRole("heading", {
      name: "Account login",
    }),
  ).toBeVisible();

  const token = await page.evaluate(() => localStorage.getItem("token"));

  expect(token).toBeNull();

  await page.screenshot({
    path: testInfo.outputPath("acceso-restringido.png"),
    animations: "disabled",
  });
});

// PID-02.5 - Token invalido
test("PID-02.5 - Token invalido", async ({ page }, testInfo) => {
  await iniciarSesion(page, "token-invalido");
  await page.goto("/crear-club");

  await llenarFormulario(page);

  const respuesta = esperarRespuesta(page);

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  expect((await respuesta).status()).toBe(401);

  await expect(
    page.getByText("Error al crear club", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/crear-club$/);

  await page.screenshot({
    path: testInfo.outputPath("token-invalido.png"),
  });
});

// PID-02.6 - Verificacion del cuerpo y encabezados
test("PID-02.6 - Datos enviados", async ({ page }, testInfo) => {
  await iniciarSesion(page);
  await page.goto("/crear-club");

  const datosPersonalizados = {
    ...club,
    colorPrimario: "#ff0000",
    colorSecundario: "#0000ff",
  };

  await llenarFormulario(page, datosPersonalizados);

  await page.screenshot({
    path: testInfo.outputPath("datos-formulario.png"),
  });

  const respuesta = esperarRespuesta(page);

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  const response = await respuesta;
  const request = response.request();

  expect(response.status()).toBe(200);

  // Verificar los ocho campos enviados
  expect(request.postDataJSON()).toEqual(datosPersonalizados);

  // Verificar el encabezado de autenticacion
  expect(request.headers()["authorization"]).toBe(`Bearer ${TOKEN}`);

  expect(request.headers()["content-type"]).toContain("application/json");

  await testInfo.attach("Peticion HTTP verificada", {
    body: JSON.stringify(
      {
        metodo: request.method(),
        url: request.url(),
        estado: response.status(),
        datos: request.postDataJSON(),
        authorization: request.headers()["authorization"],
      },
      null,
      2,
    ),
    contentType: "application/json",
  });

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await expect(page).toHaveURL(/\/panel-club$/);
});
