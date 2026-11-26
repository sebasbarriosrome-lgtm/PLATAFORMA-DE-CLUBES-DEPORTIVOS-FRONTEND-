import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const club = {
  id: 16,
  nombre: "Club PIH02 mwy143dd",
  slug: "club-pih02-mwy143dd",
};

const administrador = {
  email: "pih01-mwy0q4bm@example.com",
  password: "Prueba123",
};

const deportista = {
  nombre: "Juan",
  apellido: "Lopez",
  email: `pih03-${Date.now().toString(36)}@example.com`,
  password: "Prueba123",
};

const solicitud = {
  clubId: club.id,
  rol: "deportista",
  mensaje: "Deseo ingresar al club deportivo",
  peso: 70,
  estatura: 175,
  experiencia: "",
  especialidad: "",
};

function esperarRespuesta(page, endpoint, metodo) {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}${endpoint}` &&
      response.request().method() === metodo,
  );
}

async function iniciarSesion(page, usuario) {
  await page.goto("/login");

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(usuario.password);

  const respuesta = esperarRespuesta(page, "/usuarios/login", "POST");

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(200);

  const datos = await response.json();

  expect(datos.email).toBe(usuario.email);
  expect(datos.token.split(".")).toHaveLength(3);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(
    datos.token,
  );

  return datos.token;
}

test("PIH-03 - Exploracion y solicitud de ingreso", async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);

  // PASO 1 - Registrar deportista

  await page.goto("/register");

  await page.getByPlaceholder("First name").fill(deportista.nombre);

  await page.getByPlaceholder("Last name").fill(deportista.apellido);

  await page.getByPlaceholder("E-mail").fill(deportista.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(deportista.password);

  const registro = esperarRespuesta(page, "/usuarios/register", "POST");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const registroResponse = await registro;

  expect(registroResponse.status()).toBe(200);

  await expect(
    page.getByText("Usuario registrado correctamente"),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("01-registro-deportista.png"),
    animations: "disabled",
  });

  await expect(page).toHaveURL(/\/login$/);

  // PASO 2 - Autenticacion del deportista

  const tokenDeportista = await iniciarSesion(page, deportista);

  await expect(
    page
      .getByText(deportista.email, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("02-deportista-autenticado.png"),
    animations: "disabled",
  });

  // PASO 3 - Explorar directorio

  const directorio = esperarRespuesta(page, "/clubs", "GET");

  await page.goto("/clubs");

  const directorioResponse = await directorio;

  expect(directorioResponse.status()).toBe(200);

  await expect(
    page.getByRole("heading", {
      name: "Directorio de clubes",
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("03-directorio-clubes.png"),
    animations: "disabled",
  });

  // PASO 4 - Buscar el club

  await page.getByPlaceholder("Buscar...").fill(club.nombre);

  const tarjeta = page.locator("article").filter({
    has: page.getByRole("heading", {
      name: club.nombre,
      exact: true,
    }),
  });

  await expect(tarjeta).toHaveCount(1);
  await expect(tarjeta).toBeVisible();

  await expect(
    tarjeta.getByText("activo", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("04-club-localizado.png"),
    animations: "disabled",
  });

  // PASO 5 - Consultar informacion del club

  const detalle = esperarRespuesta(page, `/clubs/slug/${club.slug}`, "GET");

  await tarjeta
    .getByRole("link", {
      name: "Ver club",
    })
    .click();

  const detalleResponse = await detalle;

  expect(detalleResponse.status()).toBe(200);

  const datosClub = await detalleResponse.json();

  expect(Number(datosClub.id)).toBe(club.id);
  expect(datosClub.nombre).toBe(club.nombre);

  await expect(
    page.getByRole("heading", {
      name: club.nombre,
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    page.getByText("3001234567", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("05-vista-del-club.png"),
    animations: "disabled",
    fullPage: true,
  });

  // PASO 6 - Completar solicitud deportiva

  await page
    .getByRole("button", {
      name: "Solicitar ingreso",
      exact: true,
    })
    .click();

  await expect(
    page.getByRole("heading", {
      name: `Únete al club ${club.nombre}`,
    }),
  ).toBeVisible();

  const selectorRol = page.locator("select").filter({
    has: page.locator('option[value="deportista"]'),
  });

  await expect(selectorRol).toBeVisible();

  await selectorRol.selectOption("deportista");

  await expect(selectorRol).toHaveValue("deportista");

  await page
    .getByPlaceholder("Escribe un mensaje para el club")
    .fill(solicitud.mensaje);

  await page.locator('select[name="peso"]').selectOption("70");

  await page.locator('select[name="estatura"]').selectOption("175");

  await page.screenshot({
    path: testInfo.outputPath("06-formulario-solicitud.png"),
    animations: "disabled",
  });

  // PASO 7 - Enviar solicitud real

  const envio = esperarRespuesta(page, "/clubs/solicitud", "POST");

  await page
    .getByRole("button", {
      name: "Enviar solicitud",
      exact: true,
    })
    .click();

  const envioResponse = await envio;

  expect(envioResponse.status()).toBe(200);

  expect(envioResponse.request().postDataJSON()).toEqual(solicitud);

  const headers = await envioResponse.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${tokenDeportista}`);

  await expect(
    page.getByText("Solicitud enviada", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("07-solicitud-enviada.png"),
    animations: "disabled",
  });

  // PASO 8 - Cambiar al administrador

  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  const tokenAdmin = await iniciarSesion(page, administrador);

  expect(tokenAdmin).not.toBe(tokenDeportista);

  await page.goto("/panel-club");

  await expect(
    page
      .getByText(club.nombre, {
        exact: true,
      })
      .first(),
  ).toBeVisible();

  // PASO 9 - Consultar solicitudes recibidas

  const consulta = await page.request.get(`${API}/clubs/solicitudes`, {
    headers: {
      Authorization: `Bearer ${tokenAdmin}`,
    },
  });

  expect(consulta.status()).toBe(200);

  const solicitudes = await consulta.json();

  expect(Array.isArray(solicitudes)).toBe(true);

  const recibida = solicitudes.find(
    (s) =>
      s.nombre === deportista.nombre &&
      s.mensaje === solicitud.mensaje &&
      s.rol === "deportista" &&
      s.estado === "pendiente" &&
      Number(s.peso) === solicitud.peso &&
      Number(s.estatura) === solicitud.estatura,
  );

  expect(recibida).toBeDefined();
  expect(recibida.id).toBeTruthy();

  // Guardar evidencia de la API real

  await testInfo.attach("Solicitud recibida por administrador", {
    body: JSON.stringify(
      {
        usuario: deportista.email,
        administrador: administrador.email,
        clubId: club.id,
        registroHTTP: registroResponse.status(),
        directorioHTTP: directorioResponse.status(),
        detalleHTTP: detalleResponse.status(),
        envioHTTP: envioResponse.status(),
        consultaHTTP: consulta.status(),
        solicitudEnviada: solicitud,
        solicitudRecibida: recibida,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });

  // Visualizar solicitud en el panel administrativo

  const accesoSolicitudes = page
    .getByRole("button", { name: /solicitudes/i })
    .or(page.getByRole("link", { name: /solicitudes/i }))
    .first();

  await expect(accesoSolicitudes).toBeVisible();
  await accesoSolicitudes.click();

  const tarjetaSolicitud = page
    .locator("div.rounded-2xl")
    .filter({
      has: page.getByText(deportista.nombre, {
        exact: true,
      }),
    })
    .filter({
      has: page.getByRole("button", {
        name: "Aceptar",
        exact: true,
      }),
    })
    .filter({
      has: page.getByText(solicitud.mensaje, {
        exact: true,
      }),
    })
    .last();

  await expect(tarjetaSolicitud).toBeVisible();

  await expect(
    tarjetaSolicitud.getByText("pendiente", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(
    tarjetaSolicitud.getByText("1.75 m", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("08-solicitud-recibida.png"),
    animations: "disabled",
    fullPage: true,
  });

  console.log("=================================");
  console.log("HILO PIH-03 COMPLETADO");
  console.log("Deportista:", deportista.email);
  console.log("Club:", club.nombre);
  console.log("Club ID:", club.id);
  console.log("Solicitud ID:", recibida.id);
  console.log("Registro: CORRECTO");
  console.log("Autenticacion: CORRECTA");
  console.log("Exploracion: CORRECTA");
  console.log("Solicitud: ENVIADA");
  console.log("Recepcion: CORRECTA");
  console.log("Estado:", recibida.estado);
  console.log("Peso:", recibida.peso);
  console.log("Estatura:", recibida.estatura);
  console.log("=================================");
});
