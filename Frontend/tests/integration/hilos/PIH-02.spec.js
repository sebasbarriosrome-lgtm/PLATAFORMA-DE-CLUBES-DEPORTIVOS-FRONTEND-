import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const usuario = {
  email: "pih01-mwy0q4bm@example.com",
  password: "Prueba123",
};

const club = {
  nombre: `Club PIH02 ${Date.now().toString(36)}`,
  ciudad: "Valledupar",
  descripcion: "Club para pruebas de integracion basadas en hilos",
  logoUrl: "https://example.com/logo.png",
  bannerUrl: "https://example.com/banner.png",
  colorPrimario: "#1477f8",
  colorSecundario: "#22c55e",
  contacto: "3001234567",
};

function esperarRespuesta(page, endpoint, metodo) {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}${endpoint}` &&
      response.request().method() === metodo,
  );
}

test("PIH-02 - Creacion de club y panel administrativo", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);

  // PASO 1 - Inicio de sesion

  await page.goto("/login");

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(usuario.password);

  const login = esperarRespuesta(page, "/usuarios/login", "POST");

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const loginResponse = await login;

  expect(loginResponse.status()).toBe(200);

  const datosLogin = await loginResponse.json();

  expect(datosLogin.email).toBe(usuario.email);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  // PASO 2 - Verificar sesion real

  const sesion = await page.evaluate(() => ({
    token: localStorage.getItem("token"),
    email: localStorage.getItem("email"),
    rol: localStorage.getItem("rol"),
  }));

  expect(sesion.token).toBe(datosLogin.token);
  expect(sesion.email).toBe(usuario.email);
  expect(sesion.rol).toBe("usuario");

  expect(sesion.token.split(".")).toHaveLength(3);

  await expect(
    page
      .getByText(usuario.email, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("01-usuario-autenticado.png"),
    animations: "disabled",
  });

  // PASO 3 - Acceder al formulario

  await page.goto("/crear-club");

  await expect(
    page.getByRole("heading", {
      name: "Crear club",
      exact: true,
    }),
  ).toBeVisible();

  // PASO 4 - Completar los datos

  await page.locator('[name="nombre"]').fill(club.nombre);

  await page.locator('[name="ciudad"]').fill(club.ciudad);

  await page.locator('[name="contacto"]').fill(club.contacto);

  await page.locator('[name="descripcion"]').fill(club.descripcion);

  await page.locator('[name="urlLogo"]').fill(club.logoUrl);

  await page.locator('[name="urlBanner"]').fill(club.bannerUrl);

  await page.locator('[name="colorPrimario"]').fill(club.colorPrimario);

  await page.locator('[name="colorSecundario"]').fill(club.colorSecundario);

  await page.screenshot({
    path: testInfo.outputPath("02-formulario-club.png"),
    animations: "disabled",
  });

  // PASO 5 - Crear el club

  const creacion = esperarRespuesta(page, "/clubs", "POST");

  const panel = esperarRespuesta(page, "/clubs/panel-club", "GET");

  await page
    .getByRole("button", {
      name: "Crear club",
      exact: true,
    })
    .click();

  const creacionResponse = await creacion;

  expect(creacionResponse.status()).toBe(200);

  expect(await creacionResponse.text()).toBe("Club creado correctamente");

  expect(creacionResponse.request().postDataJSON()).toEqual(club);

  const headers = await creacionResponse.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${sesion.token}`);

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("03-club-creado.png"),
  });

  // PASO 6 - Acceder al panel

  await expect(page).toHaveURL(/\/panel-club$/);

  const panelResponse = await panel;

  expect(panelResponse.status()).toBe(200);

  const datosPanel = await panelResponse.json();

  // PASO 7 - Verificar datos reales del club

  expect(datosPanel.clubId).toBeTruthy();
  expect(datosPanel.clubNombre).toBe(club.nombre);

  await expect(
    page
      .getByText(club.nombre, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await expect(
    page
      .getByText(club.ciudad, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await expect(
    page
      .getByText(club.descripcion, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("04-panel-administrativo.png"),
    animations: "disabled",
  });

  // PASO 8 - Recargar el panel

  const nuevaConsulta = esperarRespuesta(page, "/clubs/panel-club", "GET");

  await page.reload();

  const nuevaRespuesta = await nuevaConsulta;

  expect(nuevaRespuesta.status()).toBe(200);

  const nuevoPanel = await nuevaRespuesta.json();

  expect(nuevoPanel.clubId).toBe(datosPanel.clubId);
  expect(nuevoPanel.clubNombre).toBe(club.nombre);

  await expect(page).toHaveURL(/\/panel-club$/);

  await expect(
    page
      .getByText(club.nombre, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
    sesion.token,
  );

  await page.screenshot({
    path: testInfo.outputPath("05-panel-recargado.png"),
    animations: "disabled",
  });

  // Evidencia de las operaciones realizadas

  await testInfo.attach("Resultados del hilo PIH-02", {
    body: JSON.stringify(
      {
        usuario: usuario.email,
        loginHTTP: loginResponse.status(),
        creacionHTTP: creacionResponse.status(),
        panelHTTP: panelResponse.status(),
        recargaHTTP: nuevaRespuesta.status(),
        jwtVerificado: true,
        autenticacionBearer: true,
        clubId: datosPanel.clubId,
        clubNombre: datosPanel.clubNombre,
        datosEnviados: club,
        sesionConservada: true,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });

  console.log("=================================");
  console.log("HILO PIH-02 COMPLETADO");
  console.log("Usuario:", usuario.email);
  console.log("Autenticacion: CORRECTA");
  console.log("JWT: VERIFICADO");
  console.log("Club:", club.nombre);
  console.log("Club ID:", datosPanel.clubId);
  console.log("Creacion: CORRECTA");
  console.log("Panel administrativo: ACCESIBLE");
  console.log("Sesion: CONSERVADA");
  console.log("=================================");
});
