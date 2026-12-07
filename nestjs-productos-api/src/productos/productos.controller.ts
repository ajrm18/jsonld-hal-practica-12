import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ProductoConEnlacesDto, ProductoDto } from './dto/producto.dto';
import { ProductosService } from './productos.service';
import { CrearProductoDto } from './dto/crear-producto.dto';
import { ActualizarPrecioDto } from './dto/actualizar-precio.dto';
import { JsonSchemaValidationPipe } from '../common/json-schema-validation.pipe';
import { IdDeRuta } from '../common/parse-id.pipe';
import producto from './schemas/producto.schema.v2.json';
import { API_PREFIX } from '../api-prefix';

@ApiTags('productos')
@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar productos disponibles' })
  @ApiQuery({ name: 'nombre', required: false, description: 'Filtro opcional por nombre' })
  // P1-02: la forma de la respuesta vuelve a estar documentada.
  @ApiOkResponse({ type: ProductoDto, isArray: true, description: 'Lista ordenada por id.' })
  listar(@Query('nombre') nombre?: string) {
    return this.productosService.findAll(nombre);
  }

  @Get(':id')
  @ApiParam({ name: 'id', type: Number, description: 'Entero entre 1 y 2147483647' })
  @ApiOperation({ summary: 'Obtener un producto por id' })
  @ApiOkResponse({ type: ProductoConEnlacesDto, description: 'Producto con enlaces HATEOAS.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({ description: 'El id no es un entero valido o no cabe en integer.' })
  async obtener(@IdDeRuta() id: number) {
    const producto = await this.productosService.findOne(id);
    // P2-04: reto de la Semana 2 (nivel 3 de Richardson), enlaces HATEOAS en el GET por id.
    const href = `/${API_PREFIX}/productos/${producto.id}`;
    return {
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      categoria: producto.categoria,
      _links: {
        self: { href, method: 'GET' },
        actualizar: { href, method: 'PUT' },
        actualizarPrecio: { href, method: 'PATCH' },
        eliminar: { href, method: 'DELETE' },
      },
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear un producto nuevo (validado con JSON Schema)' })
  @ApiBody({ schema: producto as object })
  // P2-05: tipo de la respuesta y header Location documentados.
  @ApiCreatedResponse({
    type: ProductoDto,
    description: 'Producto creado; header Location con su URI.',
    headers: { Location: { description: 'URI del producto creado', schema: { type: 'string', example: '/api/v1/productos/5' } } },
  })
  @ApiBadRequestResponse({ description: 'El cuerpo no cumple el contrato JSON Schema.' })
  async crear(
    @Body(new JsonSchemaValidationPipe(producto)) body: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const nuevo = await this.productosService.crear(body);
    res.setHeader('Location', `/${API_PREFIX}/productos/${nuevo.id}`);
    return nuevo;
  }

  @Put(':id')
  @ApiParam({ name: 'id', type: Number, description: 'Entero entre 1 y 2147483647' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Reemplazar un producto completo' })
  @ApiNoContentResponse({ description: 'Producto reemplazado.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({ description: 'Cuerpo invalido o id fuera de rango.' })
  async reemplazar(
    @IdDeRuta() id: number,
    @Body() dto: CrearProductoDto,
  ) {
    await this.productosService.reemplazar(id, dto);
  }

  @Patch(':id')
  @ApiParam({ name: 'id', type: Number, description: 'Entero entre 1 y 2147483647' })
  @ApiOperation({ summary: 'Actualizar parcialmente el precio de un producto' })
  @ApiOkResponse({ type: ProductoDto, description: 'Producto con el precio guardado.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({ description: 'Precio invalido o id fuera de rango.' })
  async actualizarPrecio(
    @IdDeRuta() id: number,
    @Body() dto: ActualizarPrecioDto,
  ) {
    return this.productosService.actualizarPrecio(id, dto);
  }

  @Delete(':id')
  @ApiParam({ name: 'id', type: Number, description: 'Entero entre 1 y 2147483647' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un producto' })
  @ApiNoContentResponse({ description: 'Producto eliminado.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({ description: 'El id no es un entero valido o no cabe en integer.' })
  async eliminar(@IdDeRuta() id: number) {
    await this.productosService.eliminar(id);
  }
}