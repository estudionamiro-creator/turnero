import "./globals.css";

export const metadata = {
  title: "HoraLibre! - Turnos para consultorios",
  description:
    "HoraLibre! es la forma mas simple de organizar los turnos de tu consultorio: tus pacientes reservan online y vos manejas todo desde un panel.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className="bg-paper-texture min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
