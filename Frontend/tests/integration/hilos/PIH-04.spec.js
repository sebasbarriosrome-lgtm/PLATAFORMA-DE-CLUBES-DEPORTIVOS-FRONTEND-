import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const administrador = {
  email: "pih01-mwy0q4bm@example.com",
  password: "Prueba123",
};

const deportista = {
  email: "pih03-mwy2bkh1@example.com",
  password: "Prueba123",
};

const club = {
  id: 16,
  nombre: "Club PIH02 mwy143dd",
};

const solicitudId = 8;

async function iniciarSesion(page, usuario) {
  await page.goto("/login");

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page.getByPlaceholder("Password").fill(usuario.password);

  const respuesta = page.waitForResponse(
    (response) =>
      response.url().endsWith("/usuarios/login") &&
      response.request().method() === "POST",
  );

  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  const login = await respuesta;

  expect(login.status()).toBe(200);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  const token = await page.evaluate(() => localStorage.getItem("token"));

  expect(token).toBeTruthy();
  expect(token.split(".")).toHaveLength(3);

  return token;
}

test("PIH-04 - Aceptacion e incorporacion del deportista", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(90000);

  // PASO 1: Autenticacion del administrador
  const tokenAdmin = await iniciarSesion(page, administrador);

  await expect(
    page.getByText(administrador.email, { exact: true }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("01-perfil-administrador.png"),
    fullPage: true,
  });

  // PASO 2: Acceso al panel administrativo
  await page.getByRole("button", { name: /Ir a mi club/i }).click();

  await expect(page).toHaveURL(/\/panel-club$/);

  await expect(
    page.getByText(club.nombre, { exact: true }).first(),
  ).toBeVisible();

  // PASO 3: Consulta de solicitudes pendientes
  const consultaInicial = await page.request.get(`${API}/clubs/solicitudes`, {
    headers: {
      Authorization: `Bearer ${tokenAdmin}`,
    },
  });

  expect(consultaInicial.status()).toBe(200);

  const solicitudes = await consultaInicial.json();

  const solicitud = solicitudes.find((s) => Number(s.id) === solicitudId);

  expect(solicitud).toBeDefined();
  expect(solicitud.estado).toBe("pendiente");
  expect(solicitud.rol).toBe("deportista");
  expect(Number(solicitud.peso)).toBe(70);
  expect(Number(solicitud.estatura)).toBe(175);

  await page
    .getByRole("button", {
      name: /Solicitudes/i,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "Solicitudes",
      exact: true,
    }),
  ).toBeVisible();

  const tarjeta = page
    .locator("div.rounded-2xl")
    .filter({
      has: page.getByText("Juan", { exact: true }),
    })
    .filter({
      has: page.getByRole("button", {
        name: "Aceptar",
        exact: true,
      }),
    });

  await expect(tarjeta).toHaveCount(1);
  await expect(tarjeta).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("02-solicitud-pendiente.png"),
    fullPage: true,
  });

  // PASO 4: Aceptacion de la solicitud
  const respuestaAceptacion = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/clubs/solicitud/${solicitudId}`) &&
      response.request().method() === "PUT",
  );

  await tarjeta
    .getByRole("button", {
      name: "Aceptar",
      exact: true,
    })
    .click();

  const aceptacion = await respuestaAceptacion;

  expect(aceptacion.ok()).toBeTruthy();

  await expect(
    page.getByText("Solicitud aceptada", {
      exact: false,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("03-solicitud-aceptada.png"),
    fullPage: true,
  });

  // PASO 5: Verificar desaparicion de la solicitud
  await expect(tarjeta).toHaveCount(0);

  const consultaFinal = await page.request.get(`${API}/clubs/solicitudes`, {
    headers: {
      Authorization: `Bearer ${tokenAdmin}`,
    },
  });

  expect(consultaFinal.status()).toBe(200);

  const solicitudesFinales = await consultaFinal.json();

  expect(solicitudesFinales.some((s) => Number(s.id) === solicitudId)).toBe(
    false,
  );

  await page.screenshot({
    path: testInfo.outputPath("04-solicitud-retirada.png"),
    fullPage: true,
  });

  // PASO 6: Autenticacion independiente del deportista
  const contextoDeportista = await browser.newContext({
    baseURL: "http://localhost:5173",
  });

  try {
    const paginaDeportista = await contextoDeportista.newPage();

    const tokenDeportista = await iniciarSesion(paginaDeportista, deportista);

    await expect(
      paginaDeportista.getByText(deportista.email, {
        exact: true,
      }),
    ).toBeVisible();

    await paginaDeportista.screenshot({
      path: testInfo.outputPath("05-perfil-deportista.png"),
      fullPage: true,
    });

    // PASO 7: Validacion del rol real
    const respuestaRol = paginaDeportista.waitForResponse(
      (response) =>
        response.url().endsWith("/usuarios/validar-rol") &&
        response.request().method() === "GET",
    );

    await paginaDeportista
      .getByRole("button", { name: /Ir a mi club/i })
      .click();

    const rolResponse = await respuestaRol;

    expect(rolResponse.status()).toBe(200);

    const datosRol = await rolResponse.json();

    expect(datosRol.tienePanel).toBe(true);

    expect(String(datosRol.rol).toLowerCase()).toContain("deportista");

    // PASO 8: Acceso al panel del deportista
    await expect(paginaDeportista).toHaveURL(/\/panel-deportista$/);

    await expect(
      paginaDeportista.getByRole("heading", {
        name: "Panel del deportista",
        exact: true,
      }),
    ).toBeVisible();

    await paginaDeportista.screenshot({
      path: testInfo.outputPath("06-panel-deportista.png"),
      fullPage: true,
    });

    const tokenFinal = await paginaDeportista.evaluate(() =>
      localStorage.getItem("token"),
    );

    expect(tokenFinal).toBe(tokenDeportista);

    await testInfo.attach("Resultado del hilo PIH-04", {
      body: JSON.stringify(
        {
          administrador: administrador.email,
          deportista: deportista.email,
          clubId: club.id,
          solicitudId,
          estadoInicial: solicitud.estado,
          estadoHTTPAceptacion: aceptacion.status(),
          solicitudRetirada: true,
          validacionRol: datosRol,
          panelAccesible: true,
          sesionConservada: true,
        },
        null,
        2,
      ),
      contentType: "application/json",
    });

    console.log("================================");
    console.log("HILO PIH-04 COMPLETADO");
    console.log("Administrador:", administrador.email);
    console.log("Deportista:", deportista.email);
    console.log("Club ID:", club.id);
    console.log("Solicitud ID:", solicitudId);
    console.log("Aceptacion: CORRECTA");
    console.log("Solicitud pendiente: RETIRADA");
    console.log("Rol:", datosRol.rol);
    console.log("Panel del deportista: ACCESIBLE");
    console.log("Sesion: CONSERVADA");
    console.log("================================");
  } finally {
    await contextoDeportista.close();
  }
});
