import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const administrador = {
  email: "pih01-mwy0q4bm@example.com",
  password: "Prueba123",
};

const club = {
  id: 16,
  nombre: "Club PIH02 mwy143dd",
};

async function iniciarSesion(page, usuario) {
  await page.goto("/login");

  await page.getByPlaceholder("E-mail").fill(usuario.email);
  await page.getByPlaceholder("Password").fill(usuario.password);

  const respuesta = page.waitForResponse(
    (response) =>
      response.url().endsWith("/usuarios/login") &&
      response.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const login = await respuesta;

  expect(login.status()).toBe(200);

  await expect(page).toHaveURL(/\/UserProfile/);

  const token = await page.evaluate(() => localStorage.getItem("token"));

  expect(token).toBeTruthy();

  return token;
}

test("PIH-05 - Recepcion y rechazo de solicitud deportiva", async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(90000);

  const identificador = Date.now().toString(36);

  const solicitante = {
    nombre: "Pedro",
    apellido: "Martinez",
    email: `pih05-${identificador}@example.com`,
    password: "Prueba123",
  };

  const mensaje = `Solicitud PIH05 ${identificador}`;

  // 1. Registro del solicitante

  await page.goto("/register");

  await page.getByPlaceholder("First name").fill(solicitante.nombre);

  await page.getByPlaceholder("Last name").fill(solicitante.apellido);

  await page.getByPlaceholder("E-mail").fill(solicitante.email);

  await page.getByPlaceholder("Password").fill(solicitante.password);

  const registro = page.waitForResponse(
    (response) =>
      response.url().endsWith("/usuarios/register") &&
      response.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Create account",
    })
    .click();

  expect((await registro).status()).toBe(200);

  await expect(
    page.getByText("Usuario registrado correctamente"),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("01-registro.png"),
    fullPage: true,
  });

  await expect(page).toHaveURL(/\/login$/);

  // 2. Autenticacion del solicitante

  await iniciarSesion(page, solicitante);

  await page.screenshot({
    path: testInfo.outputPath("02-autenticacion.png"),
    fullPage: true,
  });

  // 3. Exploracion del directorio

  await page.goto("/clubs");

  await page.getByPlaceholder("Buscar...").fill(club.nombre);

  const tarjetaClub = page.locator("article").filter({
    has: page.getByRole("heading", {
      name: club.nombre,
      exact: true,
    }),
  });

  await expect(tarjetaClub).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("03-busqueda-club.png"),
    fullPage: true,
  });

  await tarjetaClub
    .getByRole("link", {
      name: "Ver club",
    })
    .click();

  await page
    .getByRole("button", {
      name: "Solicitar ingreso",
      exact: true,
    })
    .click();

  const titulo = page.getByRole("heading", {
    name: `Únete al club ${club.nombre}`,
  });

  await expect(titulo).toBeVisible();

  // 4. Formulario de solicitud

  await page
    .locator("select")
    .filter({
      has: page.locator('option[value="deportista"]'),
    })
    .selectOption("deportista");

  await page.getByPlaceholder("Escribe un mensaje para el club").fill(mensaje);

  await page
    .locator("select")
    .filter({
      has: page.getByRole("option", {
        name: "75 kg",
        exact: true,
      }),
    })
    .selectOption({ label: "75 kg" });

  await page
    .locator("select")
    .filter({
      has: page.getByRole("option", {
        name: "180 cm",
        exact: true,
      }),
    })
    .selectOption({ label: "180 cm" });

  await page.screenshot({
    path: testInfo.outputPath("04-formulario.png"),
    fullPage: true,
  });

  const envio = page.waitForResponse(
    (response) =>
      response.url().endsWith("/clubs/solicitud") &&
      response.request().method() === "POST",
  );

  await page
    .getByRole("button", {
      name: "Enviar solicitud",
      exact: true,
    })
    .click();

  expect((await envio).status()).toBe(200);

  await expect(
    page.getByText("Solicitud enviada", { exact: true }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("05-solicitud-enviada.png"),
    fullPage: true,
  });

  // 5. Autenticacion independiente del administrador

  const contextoAdmin = await browser.newContext({
    baseURL: "http://localhost:5173",
    viewport: { width: 1280, height: 720 },
  });

  try {
    const paginaAdmin = await contextoAdmin.newPage();

    const tokenAdmin = await iniciarSesion(paginaAdmin, administrador);

    // 6. Verificar recepcion desde el backend

    const consultarSolicitudes = async () => {
      const respuesta = await paginaAdmin.request.get(
        `${API}/clubs/solicitudes`,
        {
          headers: {
            Authorization: `Bearer ${tokenAdmin}`,
          },
        },
      );

      expect(respuesta.status()).toBe(200);

      return await respuesta.json();
    };

    const solicitudes = await consultarSolicitudes();

    expect(Array.isArray(solicitudes)).toBe(true);

    const solicitud = solicitudes.find((s) => s.mensaje === mensaje);

    expect(solicitud).toBeDefined();
    expect(solicitud.estado).toBe("pendiente");
    expect(solicitud.rol).toBe("deportista");
    expect(Number(solicitud.peso)).toBe(75);
    expect(Number(solicitud.estatura)).toBe(180);

    // 7. Acceso al panel administrativo

    await paginaAdmin.goto("/panel-club");

    await paginaAdmin
      .getByRole("button", {
        name: /Solicitudes/,
      })
      .click();

    const tarjetaSolicitud = paginaAdmin
      .locator("div")
      .filter({
        has: paginaAdmin.getByText(mensaje, {
          exact: true,
        }),
      })
      .filter({
        has: paginaAdmin.getByRole("button", {
          name: "Rechazar",
          exact: true,
        }),
      })
      .last();

    await expect(tarjetaSolicitud).toBeVisible();

    await paginaAdmin.screenshot({
      path: testInfo.outputPath("06-solicitud-recibida.png"),
      fullPage: true,
    });

    // 8. Rechazar solicitud

    const rechazo = paginaAdmin.waitForResponse(
      (response) =>
        response.url().endsWith(`/clubs/solicitud/${solicitud.id}`) &&
        response.request().method() === "PUT",
    );

    await tarjetaSolicitud
      .getByRole("button", {
        name: "Rechazar",
        exact: true,
      })
      .click();

    const respuestaRechazo = await rechazo;

    expect(respuestaRechazo.status()).toBe(200);

    await expect(paginaAdmin.getByText("Solicitud rechazada")).toBeVisible();

    await paginaAdmin.screenshot({
      path: testInfo.outputPath("07-solicitud-rechazada.png"),
      fullPage: true,
    });

    await expect(paginaAdmin.getByText(mensaje, { exact: true })).toHaveCount(
      0,
    );

    // 9. Verificar retirada de la solicitud

    const solicitudesFinales = await consultarSolicitudes();

    expect(solicitudesFinales.some((s) => s.id === solicitud.id)).toBe(false);

    // 10. Verificar sesion del solicitante

    await page.goto("/UserProfile");

    await expect(
      page.getByText(solicitante.email, { exact: true }),
    ).toBeVisible();

    const respuestaRol = page.waitForResponse(
      (response) =>
        response.url().includes("/usuarios/validar-rol") &&
        response.request().method() === "GET",
    );

    await page.getByRole("button", { name: /Ir a mi club/ }).click();

    const validacionRol = await respuestaRol;

    expect(validacionRol.status()).toBe(200);

    const datosRol = await validacionRol.json();

    expect(datosRol.tienePanel).toBe(false);

    await expect(page).toHaveURL(/\/crear-club$/);

    await expect(
      page.getByRole("heading", {
        name: "Crear club",
        exact: true,
      }),
    ).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("08-perfil-sin-vinculacion.png"),
      fullPage: true,
    });

    await testInfo.attach("Resultado PIH-05", {
      body: JSON.stringify(
        {
          solicitante: solicitante.email,
          administrador: administrador.email,
          clubId: club.id,
          solicitudId: solicitud.id,
          registro: true,
          autenticacion: true,
          recepcion: true,
          rechazo: true,
          solicitudRetirada: true,
          accesoDesdePerfil: false,
          verificacionSQL: "pendiente",
        },
        null,
        2,
      ),
      contentType: "application/json",
    });

    console.log("================================");
    console.log("HILO PIH-05 COMPLETADO");
    console.log("Solicitante:", solicitante.email);
    console.log("Administrador:", administrador.email);
    console.log("Club ID:", club.id);
    console.log("Solicitud ID:", solicitud.id);
    console.log("Registro: CORRECTO");
    console.log("Autenticacion: CORRECTA");
    console.log("Recepcion: CORRECTA");
    console.log("Rechazo: CORRECTO");
    console.log("Solicitud pendiente: RETIRADA");
    console.log("Acceso al club desde perfil: NO DISPONIBLE");
    console.log("Verificacion SQL: PENDIENTE");
    console.log("================================");
  } finally {
    await contextoAdmin.close();
  }
});
