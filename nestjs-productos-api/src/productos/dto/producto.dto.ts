import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductoDto {
  @ApiProperty({ example: 1, description: 'Identificador unico del producto' })
  id: number;

  @ApiProperty({
    example: 'Teclado mecanico',
    description: 'Nombre del producto',
  })
  nombre: string;

  @ApiProperty({ example: 45.9, description: 'Precio del producto en dolares' })
  precio: number;

  @ApiPropertyOptional({
    example: 'electronica',
    nullable: true,
    enum: ['electronica', 'oficina', 'hogar'],
    description: 'Categoria (contrato v2); null si no se indico',
  })
  categoria?: string | null;
}

/** Objeto enlace de HAL (Semana 12). `method` se conserva del HATEOAS de la Semana 2. */
class EnlaceDto {
  @ApiProperty({
    example: 'https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1',
  })
  href: string;

  @ApiPropertyOptional({ example: 'GET' })
  method?: string;

  @ApiPropertyOptional({ example: 'application/ld+json' })
  type?: string;

  @ApiPropertyOptional()
  title?: string;
}

class EnlacesProductoDto {
  @ApiProperty({ type: EnlaceDto }) self: EnlaceDto;
  @ApiProperty({ type: EnlaceDto }) coleccion: EnlaceDto;
  @ApiProperty({ type: EnlaceDto, name: 'ld+json' }) 'ld+json': EnlaceDto;
  @ApiProperty({ type: EnlaceDto }) canonico: EnlaceDto;
  @ApiProperty({ type: EnlaceDto }) actualizar: EnlaceDto;
  @ApiProperty({ type: EnlaceDto }) actualizarPrecio: EnlaceDto;
  @ApiProperty({ type: EnlaceDto }) eliminar: EnlaceDto;
}

/** Respuesta HAL de GET /productos/{id}: los campos de siempre + _links (cambio aditivo). */
export class ProductoConEnlacesDto extends ProductoDto {
  @ApiProperty({ type: EnlacesProductoDto })
  _links: EnlacesProductoDto;
}

class EnlaceSelfDto {
  @ApiProperty({ type: EnlaceDto }) self: EnlaceDto;
}

class ProductoEmbebidoDto extends ProductoDto {
  @ApiProperty({ type: EnlaceSelfDto }) _links: EnlaceSelfDto;
}

class EmbebidosDto {
  @ApiProperty({ type: ProductoEmbebidoDto, isArray: true })
  productos: ProductoEmbebidoDto[];
}

/** Respuesta HAL de GET /productos (Semana 12, cambio incompatible con el array de antes). */
export class ColeccionHalDto {
  @ApiProperty({ type: EnlaceSelfDto }) _links: EnlaceSelfDto;
  @ApiProperty({ type: EmbebidosDto }) _embedded: EmbebidosDto;
  @ApiProperty({ example: 3 }) total: number;
}
