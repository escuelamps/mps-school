import Link from 'next/link';
import HeaderV3 from '@/components/HeaderV3';
import FooterV3 from '@/components/FooterV3';

export const metadata = {
  title: 'Política de Privacidad y Tratamiento de Datos | Escuela MPS',
  description:
    'Política de privacidad, protección de datos personales (Ley 1581 de 2012), uso de datos en Instagram y procedimiento de eliminación de datos de Escuela Musical Mi Primer Sol (Escuela MPS).',
  alternates: {
    canonical: 'https://www.escuelamps.com/privacidad',
  },
};

export default function PrivacidadPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-color)', color: 'var(--text-primary)' }}>
      <HeaderV3 />

      <main style={{ maxWidth: '860px', margin: '0 auto', padding: '8rem 1.5rem 5rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: 'var(--accent)',
              textDecoration: 'none',
              fontSize: '0.9rem',
              fontWeight: 600,
            }}
          >
            ← Volver al inicio
          </Link>
        </div>

        <header style={{ marginBottom: '2.5rem' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: '0.78rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'var(--accent)',
              marginBottom: '0.6rem',
            }}
          >
            Habeas Data · Ley 1581 de 2012
          </span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', margin: '0 0 0.75rem', lineHeight: 1.15 }}>
            Política de Privacidad y Tratamiento de Datos Personales
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
            Última actualización: Diciembre de 2026
          </p>
        </header>

        <section
          style={{
            background: 'var(--panel-bg)',
            border: '1px solid var(--glass-border)',
            borderRadius: '16px',
            padding: '1.5rem',
            marginBottom: '2rem',
            lineHeight: 1.7,
          }}
        >
          <strong style={{ display: 'block', fontSize: '1.05rem', marginBottom: '0.4rem' }}>
            Responsable del Tratamiento: Escuela Musical Mi Primer Sol (Escuela MPS)
          </strong>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            NIT: 1030604986-1
            <br />
            Dirección: Carrera 17 # 58a - 37, Bogotá D.C., Colombia
            <br />
            Correo electrónico:{' '}
            <a href="mailto:escuelamusicalmiprimersol@gmail.com" style={{ color: 'var(--accent)' }}>
              escuelamusicalmiprimersol@gmail.com
            </a>
            <br />
            Línea de atención WhatsApp: +57 301 324 6516
            <br />
            Sitio web: https://www.escuelamps.com
          </div>
        </section>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '2rem',
            color: 'var(--text-secondary)',
            fontSize: '0.96rem',
            lineHeight: 1.75,
          }}
        >
          <section>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', marginBottom: '0.6rem' }}>
              1. Finalidad y Marco Legal
            </h2>
            <p style={{ margin: 0 }}>
              De conformidad con la Ley 1581 de 2012 y el Decreto 1377 de 2013 de la República de Colombia, Escuela
              Musical Mi Primer Sol (en adelante, <strong>Escuela MPS</strong>) garantiza la protección, privacidad y
              confidencialidad de los datos personales suministrados por estudiantes, acudientes, aspirantes y usuarios
              a través de nuestro sitio web, formularios de matrícula, evaluaciones diagnósticas y canales digitales
              oficiales.
            </p>
          </section>

          <section>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', marginBottom: '0.6rem' }}>
              2. Datos que Recopilamos en el Sitio Web
            </h2>
            <p style={{ margin: '0 0 0.75rem' }}>
              Cuando te registras, solicitas información o realizas el pago de un programa académico en{' '}
              <code>escuelamps.com</code>, podemos recopilar:
            </p>
            <ul style={{ paddingLeft: '1.3rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <li>Nombre completo del titular y/o estudiante, documento de identidad y edad.</li>
              <li>Datos de contacto: correo electrónico, número de teléfono y dirección de residencia.</li>
              <li>Información académica: instrumento o cátedra de interés, nivel y resultados del diagnóstico musical.</li>
              <li>Comprobantes y referencias de pago procesados mediante pasarelas autorizadas (Bold, PSE, Nequi / Bre-B).</li>
            </ul>
            <p style={{ margin: '0.75rem 0 0' }}>
              Estos datos se utilizan exclusivamente para fines académicos, administrativos, de facturación y de
              comunicación relacionada con los servicios educativos contratados.
            </p>
          </section>

          <section>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', marginBottom: '0.6rem' }}>
              3. Integración con Instagram y Plataforma de Meta
            </h2>
            <p style={{ margin: '0 0 0.75rem' }}>
              Escuela MPS utiliza la API oficial de Instagram (Meta Platforms, Inc.) en su cuenta profesional{' '}
              <strong>@escuelamps</strong> para gestionar comentarios y responder mensajes directos de personas
              interesadas en nuestros programas musicales. Al interactuar con nuestra cuenta de Instagram, nuestra
              aplicación puede procesar únicamente:
            </p>
            <ul style={{ paddingLeft: '1.3rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <li>Identificador técnico de usuario de Instagram (IGSID) y nombre de usuario público.</li>
              <li>Texto de los comentarios publicados en nuestras publicaciones y mensajes directos enviados a @escuelamps.</li>
              <li>Historial de conversación necesario para brindar atención al cliente y respuestas automatizadas solicitadas por el usuario.</li>
            </ul>
            <p style={{ margin: '0.75rem 0 0' }}>
              <strong>No vendemos, alquilamos ni compartimos</strong> los datos obtenidos de Instagram con terceros ni
              los utilizamos para fines distintos a responder tus consultas y gestionar la comunicación con la escuela.
            </p>
          </section>

          <section>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', marginBottom: '0.6rem' }}>
              4. Uso de Imagen Institucional
            </h2>
            <p style={{ margin: 0 }}>
              Cuando el titular autoriza expresamente el contrato de prestación de servicios y tratamiento de datos,
              autoriza el uso, publicación y etiquetado de material fotográfico o audiovisual de actividades académicas
              y recitales en las redes sociales y canales digitales oficiales de Escuela MPS con fines estrictamente
              institucionales y educativos. Esta autorización puede revocarse en cualquier momento mediante solicitud
              escrita.
            </p>
          </section>

          <section
            id="eliminacion-datos"
            style={{
              background: 'var(--panel-bg)',
              border: '1px solid var(--glass-border)',
              borderRadius: '16px',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', margin: '0 0 0.6rem' }}>
              5. Derechos del Titular y Eliminación de Datos de Usuario
            </h2>
            <p style={{ margin: '0 0 0.75rem' }}>
              Como titular de los datos personales tienes derecho a conocer, actualizar, rectificar y solicitar la
              supresión o revocatoria de la autorización sobre tus datos almacenados en nuestros sistemas (incluidos los
              registros de conversaciones e interacciones de Instagram).
            </p>
            <p style={{ margin: '0 0 0.6rem', color: 'var(--text-primary)', fontWeight: 600 }}>
              ¿Cómo solicitar la eliminación de tus datos?
            </p>
            <ol style={{ paddingLeft: '1.3rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <li>
                Envía un correo electrónico a{' '}
                <a href="mailto:escuelamusicalmiprimersol@gmail.com" style={{ color: 'var(--accent)' }}>
                  escuelamusicalmiprimersol@gmail.com
                </a>{' '}
                con el asunto <strong>&quot;Solicitud de eliminación de datos&quot;</strong>.
              </li>
              <li>
                Indica tu nombre completo y el correo electrónico, número de teléfono o usuario de Instagram
                (<code>@usuario</code>) asociado a tus interacciones.
              </li>
              <li>
                Procesaremos la eliminación definitiva de tus datos en nuestras bases de datos en un plazo máximo de{' '}
                <strong>15 días hábiles</strong> y te enviaremos confirmación por correo electrónico.
              </li>
            </ol>
          </section>

          <section>
            <h2 style={{ color: 'var(--text-primary)', fontSize: '1.25rem', marginBottom: '0.6rem' }}>
              6. Seguridad y Almacenamiento
            </h2>
            <p style={{ margin: 0 }}>
              Implementamos medidas técnicas y administrativas razonables (comunicación cifrada HTTPS, control de acceso
              autenticado para personal autorizado y almacenamiento seguro en infraestructura en la nube) para evitar la
              adulteración, pérdida, consulta o acceso no autorizado a la información personal.
            </p>
          </section>
        </div>
      </main>

      <FooterV3 />
    </div>
  );
}
