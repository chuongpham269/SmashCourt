import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components"
import type { ReactNode } from "react"

// Email không dùng được biến CSS hay Tailwind của web, nên màu được ghi trực tiếp (khớp globals.css).
export const brand = {
  name: "SmashCourt",
  navy: "#0b1220",
  green: "#1f8a4c",
  lime: "#d4f53c",
  text: "#1e293b",
  muted: "#64748b",
  border: "#e2e8f0",
  background: "#f4f6f9",
}

const font =
  "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

export function EmailLayout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <Html lang="vi">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: brand.background,
          fontFamily: font,
          margin: 0,
          padding: "24px 0",
        }}
      >
        <Container
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 16,
            maxWidth: 520,
            margin: "0 auto",
            overflow: "hidden",
            border: `1px solid ${brand.border}`,
          }}
        >
          <Section style={{ backgroundColor: brand.navy, padding: "20px 32px" }}>
            <Text
              style={{
                color: "#ffffff",
                fontSize: 22,
                fontWeight: 800,
                fontStyle: "italic",
                letterSpacing: 0.5,
                margin: 0,
                textTransform: "uppercase",
              }}
            >
              {brand.name}
              <span style={{ color: brand.lime }}> ●</span>
            </Text>
          </Section>
          <Section style={{ padding: "28px 32px 8px" }}>{children}</Section>
          <Hr style={{ borderColor: brand.border, margin: "16px 32px" }} />
          <Section style={{ padding: "0 32px 24px" }}>
            <Text style={{ color: brand.muted, fontSize: 12, lineHeight: "18px", margin: 0 }}>
              Bạn nhận được email này vì có người dùng địa chỉ email của bạn trên {brand.name}. Nếu
              không phải bạn, hãy bỏ qua email này.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

export function EmailHeading({ children }: { children: ReactNode }) {
  return (
    <Heading
      as="h1"
      style={{ color: brand.text, fontSize: 22, fontWeight: 700, margin: "0 0 12px" }}
    >
      {children}
    </Heading>
  )
}

export function EmailText({ children }: { children: ReactNode }) {
  return (
    <Text style={{ color: brand.text, fontSize: 15, lineHeight: "24px", margin: "0 0 12px" }}>
      {children}
    </Text>
  )
}

export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "20px 0" }}>
      <Button
        href={href}
        style={{
          backgroundColor: brand.green,
          borderRadius: 10,
          color: "#ffffff",
          fontSize: 15,
          fontWeight: 600,
          padding: "12px 22px",
          textDecoration: "none",
        }}
      >
        {children}
      </Button>
    </Section>
  )
}

/** Link dạng chữ cho trường hợp nút không bấm được. */
export function EmailFallbackLink({ href }: { href: string }) {
  return (
    <Text style={{ color: brand.muted, fontSize: 12, lineHeight: "18px", wordBreak: "break-all" }}>
      Nút không hoạt động? Sao chép link này vào trình duyệt:
      <br />
      <a href={href} style={{ color: brand.green }}>
        {href}
      </a>
    </Text>
  )
}
