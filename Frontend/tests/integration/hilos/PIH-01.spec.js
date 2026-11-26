import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

test("PIH-01 - Registro, autenticacion y perfil", async ({
  page,
}, testInfo) => {
  const usuario = {
    nombre: "Carlos",
    apellido: "Perez",
    email: `pih01-${Date.now().toString(36)}@example.com`,
    password: "Prueba123",
  };

  // PASO 1 - Acceder al registro

  await page.goto("/register");

  await expect(
    page.getByRole("heading", {
      name: "Create new account",
    }),
  ).toBeVisible();

  // PASO 2 - Registrar usuario

  await page.getByPlaceholder("First name").fill(usuario.nombre);

  await page.getByPlaceholder("Last name").fill(usuario.apellido);

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(usuario.password);

  const registro = page.waitForResponse(
    (response) =>
      response.url() === `${API}/usuarios/register` &&
      response.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const registroResponse = await registro;

  expect(registroResponse.status()).toBe(200);

  await expect(
    page.getByText("Usuario registrado correctamente", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("01-registro-exitoso.png"),
  });

  // PASO 3 - Redireccion al login

  await expect(page).toHaveURL(/\/login$/);

  await expect(
    page.getByRole("heading", {
      name: "Account login",
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("02-redireccion-login.png"),
    animations: "disabled",
  });

  // PASO 4 - Iniciar sesion con el usuario registrado

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(usuario.password);

  const login = page.waitForResponse(
    (response) =>
      response.url() === `${API}/usuarios/login` &&
      response.request().method() === "POST",
  );

  const perfil = page.waitForResponse(
    (response) =>
      response.url() === `${API}/usuarios/perfil` &&
      response.request().method() === "GET",
  );

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const loginResponse = await login;

  expect(loginResponse.status()).toBe(200);

  const datosLogin = await loginResponse.json();

  // PASO 5 - Verificar JWT y sesion

  expect(datosLogin.email).toBe(usuario.email);

  expect(datosLogin.rol).toBe("usuario");

  expect(datosLogin.token.split(".")).toHaveLength(3);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  const sesion = await page.evaluate(() => ({
    token: localStorage.getItem("token"),
    email: localStorage.getItem("email"),
    rol: localStorage.getItem("rol"),
  }));

  expect(sesion.token).toBe(datosLogin.token);
  expect(sesion.email).toBe(usuario.email);
  expect(sesion.rol).toBe("usuario");

  // PASO 6 - Verificar perfil autenticado

  const perfilResponse = await perfil;

  expect(perfilResponse.status()).toBe(200);

  const headers = await perfilResponse.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${datosLogin.token}`);

  await expect(
    page
      .getByText("Carlos Perez", {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await expect(
    page
      .getByText(usuario.email, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("03-perfil-autenticado.png"),
    animations: "disabled",
  });

  // PASO 7 - Comprobar persistencia de la sesion

  const nuevaConsulta = page.waitForResponse(
    (response) =>
      response.url() === `${API}/usuarios/perfil` &&
      response.request().method() === "GET",
  );

  await page.reload();

  const nuevaRespuesta = await nuevaConsulta;

  expect(nuevaRespuesta.status()).toBe(200);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  await expect(
    page
      .getByText(usuario.email, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
    datosLogin.token,
  );

  await page.screenshot({
    path: testInfo.outputPath("04-sesion-conservada.png"),
    animations: "disabled",
  });

  // Evidencia sin exponer contrasenas ni JWT

  await testInfo.attach("Resultados del hilo PIH-01", {
    body: JSON.stringify(
      {
        usuario: usuario.email,
        registroHTTP: registroResponse.status(),
        loginHTTP: loginResponse.status(),
        perfilHTTP: perfilResponse.status(),
        recargaHTTP: nuevaRespuesta.status(),
        jwtGenerado: true,
        autenticacionBearer: true,
        sesionConservada: true,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });

  console.log("=================================");
  console.log("HILO PIH-01 COMPLETADO");
  console.log("Usuario:", usuario.email);
  console.log("Registro: CORRECTO");
  console.log("Autenticacion: CORRECTA");
  console.log("JWT: VERIFICADO");
  console.log("Perfil: CORRECTO");
  console.log("Sesion: CONSERVADA");
  console.log("=================================");
});
