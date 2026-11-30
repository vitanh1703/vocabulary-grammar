import { inlineHtml } from '../lib/format'

/** Hiển thị HTML đã được escape bởi lib/format (inlineHtml, richHtml, promptHtml...). Không truyền HTML thô vào đây. */
export function Html({ html, as: Tag = 'span', ...rest }) {
  return <Tag {...rest} dangerouslySetInnerHTML={{ __html: html }} />
}

/** Một dòng Markdown nội dòng: **đậm**, *nghiêng*, `code`. */
export function Md({ text, as = 'span', ...rest }) {
  return <Html html={inlineHtml(text)} as={as} {...rest} />
}
