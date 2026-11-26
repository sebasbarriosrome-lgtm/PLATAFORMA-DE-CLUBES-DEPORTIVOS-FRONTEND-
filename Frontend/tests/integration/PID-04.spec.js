import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const usuario = {
  email: "pid04@example.com",
  password: "Prueba123",
};

const club = {
  nombre: "Club Deportivo PID04",
  ciudad: "Valledupar",
  descripcion: "Club para pruebas de integracion descendente",
  logoUrl: "https://example.com/logo.png",
  bannerUrl: "https://example.com/banner.png",
  colorPrimario: "#1477f8",
  colorSecundario: "#22c55e",
  contacto: "3001234567",
};

// Obtener un JWT real desde Spring Boot
async function obtenerToken(request) {
  const respuesta = await request.post(`${API}/usuarios/login`, {
    data: usuario,
  });

  expect(respuesta.status()).toBe(200);

  const datos = await respuesta.json();

  expect(datos.token.split(".")).toHaveLength(3);

  return datos.token;
}

// Preparar sesion autenticada
async function iniciarSesion(page, token) {
  await page.addInitScript(
    ({ token, email }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("email", email);
      localStorage.setItem("rol", "usuario");
    },
    {
      token,
      email: usuario.email,
    },
  );
}

// Completar formulario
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

// Esperar respuesta HTTP real
function esperarRespuesta(page) {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}/clubs` &&
      response.request().method() === "POST",
  );
}

// Enviar formulario
async function enviarFormulario(page) {
  const respuesta = esperarRespuesta(page);

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  return await respuesta;
}

// PID-04.1 - Creacion valida
test("PID-04.1 - Creacion valida", async ({ page, request }, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
  await page.goto("/crear-club");

  await llenarFormulario(page);

  const respuesta = await enviarFormulario(page);

  expect(respuesta.status()).toBe(200);

  expect(await respuesta.text()).toBe("Club creado correctamente");

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("club-creado.png"),
  });

  await expect(page).toHaveURL(/\/panel-club$/);
});

// PID-04.2 - Club duplicado
test("PID-04.2 - Club duplicado", async ({ page, request }, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
  await page.goto("/crear-club");

  await llenarFormulario(page, {
    ...club,
    nombre: "Club Duplicado",
  });

  const respuesta = await enviarFormulario(page);

  expect(respuesta.status()).toBe(400);

  expect(await respuesta.json()).toEqual({
    message: "Error al crear club",
  });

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

// PID-04.3 - Excepcion general del servicio
test("PID-04.3 - Error del servicio", async ({ page, request }, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
  await page.goto("/crear-club");

  await llenarFormulario(page, {
    ...club,
    nombre: "Club Error",
  });

  const respuesta = await enviarFormulario(page);

  expect(respuesta.status()).toBe(400);

  expect(await respuesta.json()).toEqual({
    message: "Error al crear club",
  });

  await expect(
    page.getByText("Error al crear club", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/crear-club$/);

  await page.screenshot({
    path: testInfo.outputPath("error-servicio.png"),
  });
});

// PID-04.4 - Solicitud sin autenticacion
test("PID-04.4 - Sin autenticacion", async ({ page, request }, testInfo) => {
  // Comprobar la seguridad real del backend
  const respuesta = await request.post(`${API}/clubs`, {
    data: club,
  });

  expect([401, 403]).toContain(respuesta.status());

  // Comprobar la proteccion del frontend
  await page.goto("/crear-club");

  await expect(page).toHaveURL(/\/login$/);

  await expect(
    page.getByRole("heading", {
      name: "Account login",
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("acceso-restringido.png"),
    animations: "disabled",
  });

  await testInfo.attach("Acceso sin autenticacion", {
    body: JSON.stringify(
      {
        metodo: "POST",
        endpoint: "/clubs",
        estadoHTTP: respuesta.status(),
        accesoDenegado: true,
        redireccion: "/login",
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
});

// PID-04.5 - Token invalido
test("PID-04.5 - Token invalido", async ({ page }, testInfo) => {
  await iniciarSesion(page, "token-invalido-pid04");

  await page.goto("/crear-club");

  await llenarFormulario(page);

  const respuesta = await enviarFormulario(page);

  expect(respuesta.status()).toBe(401);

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

// PID-04.6 - Verificacion de datos enviados
test("PID-04.6 - Verificacion de argumentos", async ({
  page,
  request,
}, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
  await page.goto("/crear-club");

  const datosPersonalizados = {
    ...club,
    nombre: "Club Verificacion PID04",
    colorPrimario: "#ff0000",
    colorSecundario: "#0000ff",
  };

  await llenarFormulario(page, datosPersonalizados);

  await page.screenshot({
    path: testInfo.outputPath("datos-formulario.png"),
  });

  const respuesta = await enviarFormulario(page);

  expect(respuesta.status()).toBe(200);

  expect(await respuesta.text()).toBe("Club creado correctamente");

  expect(respuesta.request().postDataJSON()).toEqual(datosPersonalizados);

  const headers = await respuesta.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${token}`);

  await testInfo.attach("Datos HTTP verificados", {
    body: JSON.stringify(
      {
        metodo: "POST",
        endpoint: "/clubs",
        estadoHTTP: respuesta.status(),
        datos: datosPersonalizados,
        emailAutenticado: usuario.email,
        autenticacionBearer: true,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await expect(page).toHaveURL(/\/panel-club$/);
});
